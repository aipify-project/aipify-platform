"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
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

function statusKind(
  status: SalesPartnerProductAdminModel["rows"][number]["status"],
): "completed" | "waiting" | "needs_attention" {
  if (status === "active") return "completed";
  if (status === "draft" || status === "unlisted") return "waiting";
  return "needs_attention";
}

export function SalesPartnerProductAdminPanel({ labels }: Props) {
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [model, setModel] = useState<SalesPartnerProductAdminModel | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/app/sales-partner/products", { credentials: "same-origin" });
        const data = (await res.json().catch(() => null)) as {
          model?: SalesPartnerProductAdminModel;
          notice?: string;
        } | null;
        if (cancelled) return;
        if (!res.ok || !data?.model) {
          setPhase("error");
          setNotice(labels.retry);
          return;
        }
        setModel(data.model);
        if (
          data.notice === "license_inactive" ||
          data.model.emptyReason === "license_inactive"
        ) {
          setNotice(labels.productsLicenseInactive);
        } else if (data.notice === "product_catalog_not_published") {
          setNotice(labels.productsEmptyCatalog);
        } else {
          setNotice(labels.productsSaveBlocked);
        }
        setPhase("ready");
      } catch {
        if (!cancelled) {
          setPhase("error");
          setNotice(labels.retry);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [labels]);

  if (phase === "loading") {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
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
          <h2 className="font-semibold">{labels.productsListTitle}</h2>
          {!model?.rows.length ? (
            <div className="space-y-2">
              <p className="text-sm font-semibold">{labels.productsEmptyTitle}</p>
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.productsEmptyBody}
              </p>
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.productsEmptyAction}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {model.rows.map((row) => (
                <li
                  key={row.productKey}
                  className="rounded-xl border border-[color:var(--aipify-border)] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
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
                    </div>
                    <AipifyStatusBadge
                      status={statusKind(row.status)}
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
                  </div>
                </li>
              ))}
            </ul>
          )}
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
          <button
            type="button"
            disabled
            className="w-full rounded-xl border px-3 py-2 text-sm font-semibold opacity-50"
          >
            {labels.save}
          </button>
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.productsSaveBlocked}</p>
        </aside>
      </div>

      <ProductOfAipifyFooter module="sales_partner" contentKey="product_admin" />
    </div>
  );
}
