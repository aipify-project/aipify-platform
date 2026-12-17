"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { ProductAdminActionsMenu } from "@/components/shared/product-admin/ProductAdminActionsMenu";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  buildProductAdminActionItems,
  merchantProductAdminHrefs,
} from "@/lib/product-catalog/product-admin-actions";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import type { SalesPartnerProductAdminModel } from "@/lib/sales-partner-commercial-product/product-admin";
import {
  SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
  SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE,
  SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE,
} from "@/lib/sales-partner-commercial-product/constants";

type Props = {
  labels: SalesPartnerCommercialLabels;
};

type ClientModel = Pick<
  SalesPartnerProductAdminModel,
  "route" | "catalogFound" | "rows" | "emptyReason"
>;

function statusKind(
  status: SalesPartnerProductAdminModel["rows"][number]["status"],
): "completed" | "waiting" | "needs_attention" {
  if (status === "active") return "completed";
  if (status === "draft" || status === "unlisted") return "waiting";
  return "needs_attention";
}

export function SalesPartnerProductAdminPanel({ labels }: Props) {
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [model, setModel] = useState<ClientModel | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12_000);
    (async () => {
      try {
        const res = await fetch("/api/app/sales-partner/products", {
          credentials: "same-origin",
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => null)) as {
          model?: ClientModel;
          canPersist?: boolean;
        } | null;
        if (cancelled) return;
        if (!res.ok || !data?.model) {
          setPhase("error");
          setNotice(labels.retry);
          return;
        }
        setModel(data.model);
        setSelectedKey(data.model.rows[0]?.productKey ?? null);
        if (data.model.emptyReason === "license_inactive") {
          setNotice(labels.productsLicenseInactive);
        } else if (data.model.emptyReason === "catalog_not_published" || !data.model.catalogFound) {
          setNotice(labels.productsEmptyCatalog);
        } else {
          setNotice(null);
        }
        setPhase("ready");
      } catch {
        if (!cancelled) {
          setPhase("error");
          setNotice(labels.retry);
        }
      } finally {
        window.clearTimeout(timeout);
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [labels]);

  const filtered = useMemo(() => {
    const rows = model?.rows ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (row) =>
        row.title.toLowerCase().includes(q) ||
        row.subtitle.toLowerCase().includes(q) ||
        row.productKey.toLowerCase().includes(q),
    );
  }, [model?.rows, query]);

  const selected = filtered.find((row) => row.productKey === selectedKey) ?? filtered[0] ?? null;

  async function onSaveAttempt() {
    setSaveNotice(null);
    const res = await fetch("/api/app/sales-partner/products", {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productKey: selected?.productKey ?? null }),
    });
    const data = (await res.json().catch(() => null)) as { persisted?: boolean } | null;
    if (data?.persisted === true) {
      setSaveNotice(null);
      return;
    }
    setSaveNotice(labels.productsSaveBlocked);
  }

  if (phase === "loading") {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
        <h1 className="text-2xl font-semibold">{labels.productsTitle}</h1>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="alert">
          {notice ?? labels.retry}
        </p>
        <button
          type="button"
          className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white"
          onClick={() => {
            setPhase("loading");
            setNotice(null);
            void (async () => {
              try {
                const res = await fetch("/api/app/sales-partner/products", {
                  credentials: "same-origin",
                  signal: AbortSignal.timeout(15_000),
                });
                const data = (await res.json().catch(() => null)) as { model?: ClientModel } | null;
                if (!res.ok || !data?.model) {
                  setPhase("error");
                  setNotice(labels.retry);
                  return;
                }
                setModel(data.model);
                setSelectedKey(data.model.rows[0]?.productKey ?? null);
                setPhase("ready");
              } catch {
                setPhase("error");
                setNotice(labels.retry);
              }
            })();
          }}
        >
          {labels.retry}
        </button>
      </div>
    );
  }

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap} pb-24`}>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.productsTitle}
        </h1>
        <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.productsSubtitle}
        </p>
      </header>

      <div className="flex flex-wrap gap-3 text-sm">
        <Link
          href={SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE}
          className="font-semibold text-[color:var(--aipify-companion-purple)]"
        >
          {labels.ctaOnboarding}
        </Link>
        <Link
          href={SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE}
          className="font-semibold text-[color:var(--aipify-companion-purple)]"
        >
          {labels.ctaViewBranding}
        </Link>
        <Link
          href={SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE}
          className="font-semibold text-[color:var(--aipify-companion-purple)]"
        >
          {labels.ctaViewEmails}
        </Link>
        <Link
          href="/app/sales-partner/materials"
          className="font-semibold text-[color:var(--aipify-companion-purple)]"
        >
          {labels.ctaViewMaterials}
        </Link>
      </div>

      {notice ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
          {notice}
        </p>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-12">
        <section className={`${AppLayoutClasses.card} xl:col-span-8 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">{labels.productsListTitle}</h2>
            <label className="sr-only" htmlFor="sp-product-search">
              {labels.productsSearch}
            </label>
            <input
              id="sp-product-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={labels.productsSearch}
              className="w-full max-w-xs rounded-xl border px-3 py-2 text-sm"
            />
          </div>

          {!filtered.length ? (
            <div className="space-y-3">
              <p className="text-sm font-semibold">{labels.productsEmptyTitle}</p>
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.productsEmptyBody}
              </p>
              <button
                type="button"
                className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white"
                onClick={() => {
                  void (async () => {
                    setSaveNotice(null);
                    const res = await fetch("/api/app/sales-partner/products", {
                      method: "POST",
                      credentials: "same-origin",
                    });
                    const data = (await res.json().catch(() => null)) as {
                      persisted?: boolean;
                      notice?: string;
                    } | null;
                    if (data?.persisted === true) {
                      setSaveNotice(null);
                      return;
                    }
                    setSaveNotice(labels.productsSaveBlocked);
                  })();
                }}
              >
                {labels.productsCreateCta}
              </button>
              {saveNotice ? (
                <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
                  {saveNotice}
                </p>
              ) : null}
            </div>
          ) : (
            <ul className="space-y-3">
              {filtered.map((row) => {
                const active = selected?.productKey === row.productKey;
                const actionLabels = {
                  menuAria: labels.productActionsMenuAria,
                  edit: labels.productActionEdit,
                  commission: labels.productActionCommission,
                  stats: labels.productActionStats,
                  preview: labels.productActionPreview,
                  moveUp: labels.productActionMoveUp,
                  moveDown: labels.productActionMoveDown,
                  pause: labels.productActionPause,
                  activate: labels.productActionActivate,
                  archive: labels.productActionArchive,
                  delete: labels.productActionDelete,
                  moveUnavailable: labels.productActionMoveUnavailable,
                  destructiveUnavailable: labels.productActionDestructiveUnavailable,
                  channelUnavailable: labels.productActionChannelUnavailable,
                };
                const items = buildProductAdminActionItems(actionLabels, {
                  productKey: row.productKey,
                  salePublished: row.status === "active",
                  canReorder: false,
                  canToggleSaleChannel: false,
                  hrefs: merchantProductAdminHrefs(row.productKey),
                });
                return (
                  <li key={row.productKey}>
                    <div
                      className={`rounded-xl border p-4 transition ${
                        active
                          ? "border-emerald-500 ring-1 ring-emerald-500/40"
                          : "border-[color:var(--aipify-border)]"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedKey(row.productKey)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <h3 className="font-semibold">{row.title}</h3>
                          {row.subtitle ? (
                            <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                              {row.subtitle}
                            </p>
                          ) : null}
                          <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
                            {row.priceAvailable && row.priceLabel
                              ? row.priceLabel
                              : labels.pricingUnavailable}
                          </p>
                          {row.capacityHint != null ? (
                            <p className="mt-1 text-xs text-[color:var(--aipify-text-muted)]">
                              {row.capacityHint} {labels.seatsLabel}
                            </p>
                          ) : null}
                        </button>
                        <div className="flex shrink-0 items-start gap-2">
                          <AipifyStatusBadge
                            kind={statusKind(row.status)}
                            label={
                              row.status === "active"
                                ? labels.productsStatusActive
                                : row.status === "draft"
                                  ? labels.productsStatusDraft
                                  : row.status === "unlisted"
                                    ? labels.productsStatusUnlisted
                                    : labels.productsStatusUnavailable
                            }
                          />
                          <ProductAdminActionsMenu
                            labels={actionLabels}
                            items={items}
                            onAction={(action) => {
                              if (action === "edit" || action === "commission") {
                                setSelectedKey(row.productKey);
                              }
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="space-y-3 border-t border-[color:var(--aipify-border)] pt-4">
            <h3 className="font-semibold">{labels.productsDetailTitle}</h3>
            <div className="space-y-2">
              <h4 className="text-sm font-semibold">{labels.productsMediaTitle}</h4>
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.productsMediaEmpty}
              </p>
              <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-[color:var(--aipify-border)] bg-white text-sm text-[color:var(--aipify-text-muted)]">
                {labels.productsMediaTitle}
              </div>
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-semibold">{labels.productsPricingTitle}</h4>
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {selected?.priceAvailable && selected.priceLabel
                  ? selected.priceLabel
                  : labels.pricingUnavailable}
              </p>
            </div>
          </div>
        </section>

        <aside className={`${AppLayoutClasses.card} xl:col-span-4 space-y-4`}>
          <h2 className="font-semibold">{labels.productsSidebarTitle}</h2>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.productsSidebarBody}
          </p>
          <div className="space-y-2 text-sm">
            <p className="font-medium">{labels.productsChannelSellers}</p>
            <p className="text-[color:var(--aipify-text-secondary)]">
              {labels.productsChannelSellersHint}
            </p>
          </div>
          <div className="space-y-2 border-t border-[color:var(--aipify-border)] pt-4 text-sm">
            <p className="font-medium">{labels.productsOrganizationTitle}</p>
            <p className="text-[color:var(--aipify-text-secondary)]">
              {labels.productsOrganizationBody}
            </p>
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[color:var(--aipify-border)] bg-white/95 backdrop-blur">
        <div
          className={`${AppLayoutClasses.pageWidth} flex flex-wrap items-center justify-between gap-3 py-3`}
        >
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {saveNotice ?? labels.productsStickySave}
          </p>
          <button
            type="button"
            onClick={() => void onSaveAttempt()}
            className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white"
          >
            {labels.save}
          </button>
        </div>
      </div>

      <ProductOfAipifyFooter module="sales_partner" contentKey="product_admin" />
    </div>
  );
}
