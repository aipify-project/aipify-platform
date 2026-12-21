"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { SalesPartnerConfirmDialog } from "@/components/app/sales-partner-commercial/SalesPartnerConfirmDialog";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { CommissionChoiceTile } from "@/components/app/sales-partner-commercial/CommissionChoiceTile";
import { CommissionSplitPreview } from "@/components/app/sales-partner-commercial/CommissionSplitPreview";
import { ProductAdminActionsMenu } from "@/components/shared/product-admin/ProductAdminActionsMenu";
import {
  buildProductCommissionAdminModalLabels,
  ProductCommissionAdminModal,
} from "@/components/shared/product-admin/ProductCommissionAdminModal";
import {
  buildProductAdminActionItems,
  merchantProductAdminHrefs,
} from "@/lib/product-catalog/product-admin-actions";
import {
  defaultProductCommissionDraft,
  validateProductCommissionDraft,
  type ProductCommissionMode,
  type ProductCommissionRegisterDraft,
  type ProductEarningTrigger,
} from "@/lib/sales-partner-commercial-product/product-commission-register";
import {
  merchantDraftToVariantDefinitions,
  variantDefinitionsToMerchantDraftPatch,
} from "@/lib/sales-partner-commercial-product/merchant-commission-modal-adapter";
import { computeCommissionSplitPreview } from "@/lib/sales-partner-commercial-product/commission-split-preview";
import {
  addOptionDef,
  addOptionValue,
  previewVariantCombinations,
} from "@/lib/sales-partner-commercial-product/merchant-product-variants";
import {
  formatLedgerMoneyMajor,
  formatLedgerPercent,
  ledgerNumericText,
} from "@/lib/sales-partner-commercial-product/ledger-numeric-display";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { isPercentCommissionActivatable } from "@/lib/product-catalog/percent-commission-contract";
import type { ProductVariantDefinition } from "@/lib/product-catalog/variants";

type ListRow = {
  id: string;
  draft: ProductCommissionRegisterDraft;
  mappingStatus: string;
};

type Props = { labels: SalesPartnerCommercialLabels; locale?: string };

const TRIGGERS: ProductEarningTrigger[] = [
  "first_confirmed_payment",
  "second_distinct_paid_period",
  "every_qualifying_payment",
];

export function SalesPartnerProductCommissionPanel({ labels, locale = "" }: Props) {
  const [rows, setRows] = useState<ListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [writesActivated, setWritesActivated] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [mappingOpen, setMappingOpen] = useState(false);
  const [draft, setDraft] = useState<ProductCommissionRegisterDraft>(defaultProductCommissionDraft());
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalRowId, setModalRowId] = useState<string | null>(null);
  const [archiveId, setArchiveId] = useState<string | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [unpublishId, setUnpublishId] = useState<string | null>(null);
  const [unpublishing, setUnpublishing] = useState(false);
  const [optionLabel, setOptionLabel] = useState("");
  const [valueLabel, setValueLabel] = useState("");
  const [activeOptionKey, setActiveOptionKey] = useState<string | null>(null);
  const split = useMemo(
    () =>
      computeCommissionSplitPreview({
        orderNetMajor: draft.referencePriceMajor ?? 0,
        mode: draft.mode,
        fixedAmountMajor: draft.fixedAmountMajor,
        percentOfEligible: draft.percentRate,
      }),
    [draft],
  );

  async function reload() {
    setLoading(true);
    try {
      const res = await fetch("/api/app/sales-partner/product-commissions", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as {
        rows?: ListRow[];
        writesActivated?: boolean;
      } | null;
      if (!res.ok || !data) {
        setLoadError(true);
        setRows([]);
        setWritesActivated(false);
        return;
      }
      setLoadError(false);
      setRows(Array.isArray(data.rows) ? data.rows : []);
      setWritesActivated(data.writesActivated === true);
    } catch {
      setLoadError(true);
      setRows([]);
      setWritesActivated(false);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  const percentActivatable = isPercentCommissionActivatable();

  function selectMode(mode: ProductCommissionMode) {
    if (mode === "percent" && !percentActivatable) {
      setNotice(labels.productCommissionPercentBlocked);
      setDraft((prev) => ({ ...prev, mode: "fixed", percentRate: null }));
      return;
    }
    setDraft((prev) => ({ ...prev, mode }));
  }

  function selectTrigger(earningTrigger: ProductEarningTrigger) {
    setDraft((prev) => ({
      ...prev,
      earningTrigger,
      isSubscriptionProduct:
        earningTrigger === "first_confirmed_payment" ? prev.isSubscriptionProduct : true,
    }));
  }

  async function persistProduct(publish: boolean) {
    if (!writesActivated) {
      setNotice(labels.productCommissionSaveBlocked);
      return;
    }
    if (draft.mode === "percent" && !percentActivatable) {
      setNotice(labels.productCommissionPercentBlocked);
      return;
    }
    const nextDraft = {
      ...draft,
      publicationStatus: publish ? "published" : draft.publicationStatus === "published" ? "published" : "draft",
    } as ProductCommissionRegisterDraft;
    const validated = validateProductCommissionDraft(nextDraft);
    if (!validated.ok) {
      setNotice(
        publish
          ? labels.productCommissionNeedsPriceCommission
          : labels.productCommissionInvalid,
      );
      setMappingOpen(true);
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/app/sales-partner/product-commissions", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...validated.value,
          id: editingId,
          publicationStatus: publish ? "published" : validated.value.publicationStatus,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        persisted?: boolean;
        operationalSaved?: boolean;
        error?: string;
        issues?: string[];
      } | null;
      // Never treat blocked/false persistence as success.
      if (data?.persisted === true || data?.operationalSaved === true) {
        setNotice(publish ? labels.productCommissionPublished : labels.productCommissionSaved);
        setEditing(false);
        setEditingId(null);
        setMappingOpen(false);
        setDraft(defaultProductCommissionDraft());
        await reload();
      } else if (Array.isArray(data?.issues) && data!.issues!.length) {
        setNotice(
          publish
            ? labels.productCommissionNeedsPriceCommission
            : labels.productCommissionInvalid,
        );
        setMappingOpen(true);
      } else {
        setNotice(labels.productCommissionSaveFailed);
      }
    } finally {
      setSaving(false);
    }
  }

  async function unpublishProduct() {
    if (!unpublishId || !writesActivated) return;
    setUnpublishing(true);
    try {
      const res = await fetch("/api/app/sales-partner/product-commissions", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unpublish", id: unpublishId }),
      });
      const data = (await res.json().catch(() => null)) as { persisted?: boolean } | null;
      if (data?.persisted === true) {
        setNotice(labels.productCommissionUnpublished);
        setUnpublishId(null);
        await reload();
      } else {
        setNotice(labels.productCommissionSaveFailed);
      }
    } finally {
      setUnpublishing(false);
    }
  }

  async function archiveProduct() {
    if (!archiveId || !writesActivated) return;
    setArchiving(true);
    try {
      const res = await fetch("/api/app/sales-partner/product-commissions", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive", id: archiveId }),
      });
      const data = (await res.json().catch(() => null)) as { persisted?: boolean } | null;
      if (data?.persisted === true) {
        setNotice(labels.productCommissionArchived);
        setArchiveId(null);
        await reload();
      } else {
        setNotice(labels.productCommissionSaveFailed);
      }
    } finally {
      setArchiving(false);
    }
  }

  function cancelEdit() {
    setEditing(false);
    setEditingId(null);
    setMappingOpen(false);
    setDraft(defaultProductCommissionDraft());
    setNotice(null);
  }

  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <h2 className="font-semibold">{labels.productCommissionTitle}</h2>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.productCommissionSubtitle}
        </p>
        <p className="text-xs text-[color:var(--aipify-text-muted)]">
          {labels.productCommissionGeneralLinkHint}{" "}
          <Link
            href="/app/sales-partner/settings?tab=commission"
            className="underline text-[color:var(--aipify-link)]"
          >
            {labels.salesHubTabRules}
          </Link>
        </p>
      </header>

      {loading ? (
        <div className="flex min-h-[100px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      ) : loadError ? (
        <section className={`${AppLayoutClasses.card} space-y-2`}>
          <AipifyStatusBadge kind="needs_attention" label={labels.retry} />
          <button
            type="button"
            onClick={() => void reload()}
            className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-[color:var(--aipify-border)] px-4 text-sm font-medium"
          >
            {labels.retry}
          </button>
        </section>
      ) : rows.length === 0 ? (
        <section className={`${AppLayoutClasses.card} space-y-2`}>
          <AipifyStatusBadge kind="needs_attention" label={labels.productCommissionEmpty} />
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.productCommissionEmptyBody}
          </p>
          <button
            type="button"
            onClick={() => {
              setDraft(defaultProductCommissionDraft());
              setEditingId(null);
              setEditing(true);
            }}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white shadow-sm hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            <Plus className="h-4 w-4 text-emerald-300" aria-hidden />
            {labels.productCommissionAdd}
          </button>
        </section>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[color:var(--aipify-border)] bg-white">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b text-left text-[color:var(--aipify-text-muted)]">
                <th className="px-3 py-2 font-medium">{labels.productCommissionColName}</th>
                <th className="px-3 py-2 font-medium">{labels.productCommissionColPrice}</th>
                <th className="px-3 py-2 font-medium">{labels.productCommissionColRule}</th>
                <th className="px-3 py-2 font-medium">{labels.productCommissionColTrigger}</th>
                <th className="px-3 py-2 font-medium">{labels.productCommissionColMapping}</th>
                <th className="px-3 py-2 font-medium">{labels.productCommissionColStatus}</th>
                <th className="px-3 py-2 text-right font-medium">{labels.productCommissionColActions}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const productKey =
                  row.draft.externalProductId?.trim() || row.id;
                const salePublished = row.draft.publicationStatus === "published";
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
                  productKey,
                  salePublished,
                  canReorder: false,
                  canToggleSaleChannel: writesActivated,
                  canArchive: writesActivated,
                  hrefs: merchantProductAdminHrefs(productKey),
                }).map((item) =>
                  item.id === "edit" || item.id === "commission"
                    ? { ...item, href: undefined }
                    : item,
                );
                return (
                <tr key={row.id} className="border-b last:border-0">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)] text-[10px] font-semibold text-[color:var(--aipify-text-muted)]"
                        aria-hidden
                      >
                        {(row.draft.productName || "?").trim().slice(0, 2).toUpperCase()}
                      </span>
                      <span>{row.draft.productName}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    {ledgerNumericText(
                      formatLedgerMoneyMajor(
                        row.draft.referencePriceMajor,
                        row.draft.currency,
                        locale,
                      ),
                      labels.salesHubKpiUnverifiedValue,
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {row.draft.mode === "fixed"
                      ? ledgerNumericText(
                          formatLedgerMoneyMajor(
                            row.draft.fixedAmountMajor,
                            row.draft.currency,
                            locale,
                          ),
                          labels.salesHubKpiUnverifiedValue,
                        )
                      : ledgerNumericText(
                          formatLedgerPercent(row.draft.percentRate, locale),
                          labels.salesHubKpiUnverifiedValue,
                        )}
                  </td>
                  <td className="px-3 py-2">
                    {labels.productCommissionTriggers[row.draft.earningTrigger] ??
                      labels.salesHubKpiUnverifiedValue}
                  </td>
                  <td className="px-3 py-2">
                    <AipifyStatusBadge
                      kind={
                        row.mappingStatus === "mapped_product" ||
                        row.mappingStatus === "mapped"
                          ? "completed"
                          : "waiting"
                      }
                      label={
                        row.mappingStatus === "mapped_product" ||
                        row.mappingStatus === "mapped"
                          ? labels.productCommissionMappingMapped
                          : labels.productCommissionMappingUnmapped
                      }
                    />
                  </td>
                  <td className="px-3 py-2">
                    <AipifyStatusBadge
                      kind={
                        row.draft.publicationStatus === "published"
                          ? "completed"
                          : "waiting"
                      }
                      label={
                        row.draft.publicationStatus === "published"
                          ? labels.productCommissionStatusPublished
                          : labels.productCommissionStatusDraft
                      }
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <ProductAdminActionsMenu
                      labels={actionLabels}
                      items={items}
                      onAction={(action) => {
                        if (action === "commission") {
                          setModalRowId(row.id);
                          return;
                        }
                        if (action === "edit") {
                          setDraft(row.draft);
                          setEditingId(row.id);
                          setEditing(true);
                          return;
                        }
                        if (action === "activate") {
                          setDraft(row.draft);
                          setEditingId(row.id);
                          setEditing(true);
                          return;
                        }
                        if (action === "pause") {
                          setUnpublishId(row.id);
                          return;
                        }
                        if (action === "archive") {
                          setArchiveId(row.id);
                        }
                      }}
                    />
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalRowId
        ? (() => {
            const row = rows.find((r) => r.id === modalRowId);
            if (!row) return null;
            const productKey = row.id;
            return (
              <ProductCommissionAdminModal
                open
                onClose={() => setModalRowId(null)}
                productKey={productKey}
                productTitle={row.draft.productName || productKey}
                logoSrc={row.draft.imageUrl}
                locale={locale}
                labels={buildProductCommissionAdminModalLabels({
                  title: labels.productActionCommission,
                })}
                loadVariants={async () => ({
                  ok: true,
                  variants: merchantDraftToVariantDefinitions(productKey, row.draft),
                })}
                saveVariants={async (variants: ProductVariantDefinition[]) => {
                  const patch = variantDefinitionsToMerchantDraftPatch(variants, row.draft);
                  const nextDraft = { ...row.draft, ...patch };
                  const validated = validateProductCommissionDraft(nextDraft);
                  if (!validated.ok) {
                    return { ok: false, error: labels.productCommissionInvalid };
                  }
                  const res = await fetch("/api/app/sales-partner/product-commissions", {
                    method: "POST",
                    credentials: "same-origin",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      ...validated.value,
                      id: row.id,
                      idempotencyKey: `merchant-commission-modal:${row.id}:${Date.now()}`,
                    }),
                  });
                  const body = (await res.json().catch(() => null)) as {
                    persisted?: boolean;
                    operationalSaved?: boolean;
                    error?: string;
                  } | null;
                  if (
                    !res.ok ||
                    (body?.persisted !== true && body?.operationalSaved !== true)
                  ) {
                    return {
                      ok: false,
                      error: labels.productCommissionSaveFailed,
                    };
                  }
                  return { ok: true };
                }}
                onSaved={() => void reload()}
              />
            );
          })()
        : null}

      {!editing ? (
        <button
          type="button"
          onClick={() => {
            setDraft(defaultProductCommissionDraft());
            setEditingId(null);
            setEditing(true);
          }}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white shadow-sm hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
        >
          <Plus className="h-4 w-4 text-emerald-300" aria-hidden />
          {labels.productCommissionAdd}
        </button>
      ) : (
        <section className={`${AppLayoutClasses.card} space-y-5`}>
          <h3 className="font-semibold">{labels.productCommissionFormTitle}</h3>

          {/* Product identity */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
              {labels.productCommissionSectionProduct}
            </p>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div
                className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)] text-xs font-medium text-[color:var(--aipify-text-muted)]"
                role="img"
                aria-label={labels.productCommissionImagePlaceholder}
              >
                {draft.imageUrl && /^https:\/\//i.test(draft.imageUrl) ? (
                  <img src={draft.imageUrl} alt="" className="h-full w-full object-cover" />
                ) : draft.productName.trim() ? (
                  draft.productName.trim().slice(0, 2).toUpperCase()
                ) : (
                  labels.productCommissionImagePlaceholder
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-3">
                <label className="block space-y-1 text-sm">
                  <span>{labels.productCommissionColName}</span>
                  <input
                    value={draft.productName}
                    onChange={(e) => setDraft((p) => ({ ...p, productName: e.target.value }))}
                    className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                  />
                </label>
                <label className="block space-y-1 text-sm">
                  <span>{labels.productCommissionShortDescription}</span>
                  <textarea
                    value={draft.shortDescription ?? ""}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        shortDescription: e.target.value.trim() ? e.target.value : null,
                      }))
                    }
                    rows={2}
                    className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                  />
                </label>
                <label className="block space-y-1 text-sm">
                  <span>{labels.productCommissionImageUrl}</span>
                  <input
                    value={draft.imageUrl ?? ""}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        imageUrl: e.target.value.trim() ? e.target.value.trim() : null,
                      }))
                    }
                    placeholder="https://"
                    className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                  />
                  <span className="block text-xs text-[color:var(--aipify-text-muted)]">
                    {labels.productCommissionImageHint}
                  </span>
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span>{labels.productCommissionColPrice}</span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={draft.referencePriceMajor ?? ""}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          referencePriceMajor:
                            e.target.value === "" ? null : Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    <span>{labels.commissionRuleCurrency}</span>
                    <input
                      value={draft.currency}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          currency: e.target.value.toUpperCase().slice(0, 3),
                        }))
                      }
                      className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                      maxLength={3}
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Product options / variants */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
              {labels.productCommissionSectionVariants}
            </p>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.productCommissionVariantsHint}
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                value={optionLabel}
                onChange={(e) => setOptionLabel(e.target.value)}
                placeholder={labels.productCommissionVariantsOptionPlaceholder}
                className="min-w-[10rem] flex-1 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
              />
              <button
                type="button"
                className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium"
                onClick={() => {
                  setDraft((prev) => {
                    const next = addOptionDef(prev.variants, optionLabel);
                    const created = next.options[next.options.length - 1];
                    if (created) setActiveOptionKey(created.optionKey);
                    return { ...prev, variants: next };
                  });
                  setOptionLabel("");
                }}
              >
                {labels.productCommissionVariantsAddOption}
              </button>
            </div>
            {draft.variants.options.length > 0 ? (
              <div className="space-y-2 rounded-xl border border-[color:var(--aipify-border)] p-3">
                {draft.variants.options.map((option) => (
                  <div key={option.optionKey} className="space-y-1 text-sm">
                    <button
                      type="button"
                      className={`font-medium ${activeOptionKey === option.optionKey ? "text-[#7950DF]" : ""}`}
                      onClick={() => setActiveOptionKey(option.optionKey)}
                    >
                      {option.label}
                    </button>
                    <p className="text-[color:var(--aipify-text-secondary)]">
                      {option.values.map((v) => v.label).join(", ") ||
                        labels.productCommissionVariantsNoValues}
                    </p>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2 pt-2">
                  <input
                    value={valueLabel}
                    onChange={(e) => setValueLabel(e.target.value)}
                    placeholder={labels.productCommissionVariantsValuePlaceholder}
                    className="min-w-[10rem] flex-1 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
                    disabled={!activeOptionKey}
                  />
                  <button
                    type="button"
                    disabled={!activeOptionKey}
                    className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium disabled:opacity-50"
                    onClick={() => {
                      if (!activeOptionKey) return;
                      setDraft((prev) => ({
                        ...prev,
                        variants: addOptionValue(prev.variants, activeOptionKey, valueLabel),
                      }));
                      setValueLabel("");
                    }}
                  >
                    {labels.productCommissionVariantsAddValue}
                  </button>
                  <button
                    type="button"
                    className="rounded-xl bg-[#7950DF] px-3 py-2 text-sm font-semibold text-white"
                    onClick={() => {
                      setDraft((prev) => ({
                        ...prev,
                        variants: {
                          ...prev.variants,
                          variants: previewVariantCombinations(
                            prev.variants.options,
                            prev.currency,
                          ),
                        },
                      }));
                    }}
                  >
                    {labels.productCommissionVariantsGenerate}
                  </button>
                </div>
                {draft.variants.variants.length > 0 ? (
                  <ul className="max-h-80 space-y-3 overflow-auto text-sm">
                    {draft.variants.variants.map((variant) => (
                      <li
                        key={variant.variantKey}
                        className="space-y-2 rounded-lg bg-[color:var(--aipify-canvas,#F7F6F3)] px-3 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">{variant.label}</span>
                          <label className="flex items-center gap-2 text-xs">
                            <input
                              type="checkbox"
                              checked={variant.available}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  variants: {
                                    ...prev.variants,
                                    variants: prev.variants.variants.map((row) =>
                                      row.variantKey === variant.variantKey
                                        ? { ...row, available: e.target.checked }
                                        : row,
                                    ),
                                  },
                                }))
                              }
                            />
                            {labels.productCommissionVariantsAvailable}
                          </label>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-3">
                          <label className="space-y-1 text-xs">
                            <span>{labels.productCommissionVariantsSku}</span>
                            <input
                              value={variant.sku ?? ""}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  variants: {
                                    ...prev.variants,
                                    variants: prev.variants.variants.map((row) =>
                                      row.variantKey === variant.variantKey
                                        ? { ...row, sku: e.target.value.trim() ? e.target.value : null }
                                        : row,
                                    ),
                                  },
                                }))
                              }
                              className="w-full rounded-lg border border-[color:var(--aipify-border)] px-2 py-1"
                            />
                          </label>
                          <label className="space-y-1 text-xs">
                            <span>{labels.productCommissionVariantsPrice}</span>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={variant.referencePriceMajor ?? ""}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  variants: {
                                    ...prev.variants,
                                    variants: prev.variants.variants.map((row) =>
                                      row.variantKey === variant.variantKey
                                        ? {
                                            ...row,
                                            referencePriceMajor:
                                              e.target.value === "" ? null : Number(e.target.value),
                                          }
                                        : row,
                                    ),
                                  },
                                }))
                              }
                              className="w-full rounded-lg border border-[color:var(--aipify-border)] px-2 py-1"
                            />
                          </label>
                          <label className="space-y-1 text-xs">
                            <span>{labels.productCommissionColRule}</span>
                            <select
                              value={variant.commissionMode}
                              onChange={(e) => {
                                const commissionMode =
                                  e.target.value === "fixed" || e.target.value === "percent"
                                    ? e.target.value
                                    : "inherit";
                                setDraft((prev) => ({
                                  ...prev,
                                  variants: {
                                    ...prev.variants,
                                    variants: prev.variants.variants.map((row) =>
                                      row.variantKey === variant.variantKey
                                        ? { ...row, commissionMode }
                                        : row,
                                    ),
                                  },
                                }));
                              }}
                              className="w-full rounded-lg border border-[color:var(--aipify-border)] px-2 py-1"
                            >
                              <option value="inherit">
                                {labels.productCommissionVariantsCommissionInherit}
                              </option>
                              <option value="fixed">{labels.commissionRuleFixed}</option>
                              <option value="percent">{labels.commissionRulePercent}</option>
                            </select>
                          </label>
                        </div>
                        {variant.commissionMode === "fixed" ? (
                          <label className="block max-w-xs space-y-1 text-xs">
                            <span>{labels.commissionRuleAmount}</span>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={variant.fixedAmountMajor ?? ""}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  variants: {
                                    ...prev.variants,
                                    variants: prev.variants.variants.map((row) =>
                                      row.variantKey === variant.variantKey
                                        ? {
                                            ...row,
                                            fixedAmountMajor:
                                              e.target.value === "" ? null : Number(e.target.value),
                                          }
                                        : row,
                                    ),
                                  },
                                }))
                              }
                              className="w-full rounded-lg border border-[color:var(--aipify-border)] px-2 py-1"
                            />
                          </label>
                        ) : null}
                        {variant.commissionMode === "percent" ? (
                          <label className="block max-w-xs space-y-1 text-xs">
                            <span>{labels.commissionRulePercent}</span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.01"
                              value={variant.percentRate ?? ""}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  variants: {
                                    ...prev.variants,
                                    variants: prev.variants.variants.map((row) =>
                                      row.variantKey === variant.variantKey
                                        ? {
                                            ...row,
                                            percentRate:
                                              e.target.value === "" ? null : Number(e.target.value),
                                          }
                                        : row,
                                    ),
                                  },
                                }))
                              }
                              className="w-full rounded-lg border border-[color:var(--aipify-border)] px-2 py-1"
                            />
                          </label>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Commission type */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
              {labels.productCommissionSectionCommission}
            </p>
            <div className="flex flex-wrap gap-2">
              {(["fixed", "percent"] as const).map((mode) => (
                <CommissionChoiceTile
                  key={mode}
                  selected={draft.mode === mode}
                  disabled={mode === "percent" && !percentActivatable}
                  label={
                    mode === "fixed" ? labels.commissionRuleFixed : labels.commissionRulePercent
                  }
                  description={
                    mode === "percent" && !percentActivatable
                      ? labels.productCommissionPercentBlocked
                      : undefined
                  }
                  onSelect={() => selectMode(mode)}
                />
              ))}
            </div>
            {!percentActivatable ? (
              <p className="text-xs text-[color:var(--aipify-text-muted)]" role="status">
                {labels.productCommissionPercentBlocked}
              </p>
            ) : null}
            {draft.mode === "fixed" || !percentActivatable ? (
              <label className="block max-w-xs space-y-1 text-sm">
                <span>{labels.commissionRuleAmount}</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={draft.fixedAmountMajor ?? ""}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      mode: "fixed",
                      fixedAmountMajor: e.target.value === "" ? null : Number(e.target.value),
                      percentRate: null,
                    }))
                  }
                  className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                />
              </label>
            ) : (
              <label className="block max-w-xs space-y-1 text-sm">
                <span>{labels.commissionRulePercent}</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={draft.percentRate ?? ""}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      percentRate: e.target.value === "" ? null : Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                />
              </label>
            )}
            <p className="text-xs text-[color:var(--aipify-text-muted)]">
              {labels.productCommissionBillingIntervalHint}
            </p>
          </div>

          {/* Earning trigger — first / second successful payment / recurring */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
              {labels.productCommissionColTrigger}
            </p>
            <div className="flex flex-wrap gap-2">
              {TRIGGERS.map((trigger) => (
                <CommissionChoiceTile
                  key={trigger}
                  selected={draft.earningTrigger === trigger}
                  label={labels.productCommissionTriggers[trigger]}
                  onSelect={() => selectTrigger(trigger)}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <CommissionChoiceTile
                selected={!draft.isSubscriptionProduct}
                label={labels.commissionSplitBillingOneTime}
                onSelect={() =>
                  setDraft((prev) => ({
                    ...prev,
                    isSubscriptionProduct: false,
                    earningTrigger: "first_confirmed_payment",
                  }))
                }
              />
              <CommissionChoiceTile
                selected={draft.isSubscriptionProduct}
                label={labels.commissionSplitBillingSubscription}
                onSelect={() =>
                  setDraft((prev) => ({
                    ...prev,
                    isSubscriptionProduct: true,
                  }))
                }
              />
            </div>
          </div>

          {/* Illustrative product economy (D04) — reference price, not paid net */}
          <CommissionSplitPreview
            locale={locale}
            currency={draft.currency}
            split={split.ok ? split : null}
            invalidMessage={
              split.ok
                ? null
                : split.reason === "fixed_exceeds_order"
                  ? labels.commissionSplitFixedExceedsOrder
                  : split.reason === "percent_out_of_bounds"
                    ? labels.commissionSplitPercentInvalid
                    : labels.productCommissionPreviewHint
            }
            product={{
              name: draft.productName.trim() || labels.productCommissionColName,
              billingKind: draft.isSubscriptionProduct ? "subscription" : "one_time",
              companyKeepLabel: labels.commissionSplitCompanyKeepsNamed.replace(
                "{company}",
                draft.productName.trim().split(/\s+[–-]/)[0]?.trim() ||
                  labels.commissionSplitCompanyLegend,
              ),
            }}
            triggerText={labels.productCommissionTriggers[draft.earningTrigger]}
            labels={{
              exampleTitle: labels.productCommissionSectionExample,
              sellerEarns: labels.commissionSplitSellerEarns,
              companyKeeps: labels.commissionSplitCompanyKeeps,
              orderValue: labels.commissionSplitOrderValue,
              sellerCommission: labels.commissionSplitSellerCommission,
              beforeCosts: labels.commissionSplitBeforeCosts,
              sellerLegend: labels.commissionSplitSellerLegend,
              companyLegend: labels.commissionSplitCompanyLegend,
              productPrice: labels.commissionSplitProductPrice,
              billingKindOneTime: labels.commissionSplitBillingOneTime,
              billingKindSubscription: labels.commissionSplitBillingSubscription,
              referenceBasisNote: labels.productCommissionPreviewHint,
            }}
          />

          {/* Advanced mapping */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setMappingOpen((v) => !v)}
              className="flex w-full items-center justify-between rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-left text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              aria-expanded={mappingOpen}
            >
              <span>{labels.productCommissionAdvancedMapping}</span>
              <span className="text-[color:var(--aipify-text-muted)]" aria-hidden>
                {mappingOpen ? "−" : "+"}
              </span>
            </button>
            {mappingOpen ? (
              <div className="space-y-3 rounded-xl border border-[color:var(--aipify-border)] px-3 py-3">
                <p className="text-xs text-[color:var(--aipify-text-muted)]">
                  {labels.productCommissionAdvancedMappingHint}
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="space-y-1 text-sm">
                    <span>{labels.productCommissionProvider}</span>
                    <input
                      value={draft.providerNamespace ?? ""}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          providerNamespace: e.target.value.trim() ? e.target.value : null,
                        }))
                      }
                      className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    <span>{labels.productCommissionExternalProduct}</span>
                    <input
                      value={draft.externalProductId ?? ""}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          externalProductId: e.target.value.trim() ? e.target.value : null,
                        }))
                      }
                      className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    <span>{labels.productCommissionExternalVariant}</span>
                    <input
                      value={draft.externalVariantId ?? ""}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          externalVariantId: e.target.value.trim() ? e.target.value : null,
                        }))
                      }
                      className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                    />
                  </label>
                </div>
                <label className="block space-y-1 text-sm">
                  <span>{labels.productCommissionSalesPage}</span>
                  <input
                    value={draft.salesPageUrl ?? ""}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        salesPageUrl: e.target.value.trim() ? e.target.value : null,
                      }))
                    }
                    className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                    placeholder="https://"
                  />
                </label>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={saving || !writesActivated}
              onClick={() => void persistProduct(false)}
              className="inline-flex min-h-10 items-center justify-center rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white shadow-sm disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {labels.save}
            </button>
            <button
              type="button"
              disabled={saving || !writesActivated}
              onClick={() => void persistProduct(true)}
              className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-emerald-600 px-4 text-sm font-medium text-emerald-800 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {labels.productCommissionPublish}
            </button>
            <button
              type="button"
              onClick={cancelEdit}
              className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-[color:var(--aipify-border)] px-4 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {labels.cancel}
            </button>
          </div>
          {!writesActivated ? (
            <p className="text-xs text-[color:var(--aipify-text-muted)]">
              {labels.productCommissionSaveBlocked}
            </p>
          ) : null}
        </section>
      )}

      {notice ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
          {notice}
        </p>
      ) : null}

      <SalesPartnerConfirmDialog
        open={unpublishId != null}
        title={labels.productCommissionUnpublishConfirmTitle}
        body={labels.productCommissionUnpublishConfirmBody}
        confirmLabel={labels.productActionPause}
        cancelLabel={labels.cancel}
        busy={unpublishing}
        onConfirm={() => void unpublishProduct()}
        onCancel={() => setUnpublishId(null)}
      />
      <SalesPartnerConfirmDialog
        open={archiveId != null}
        title={labels.productCommissionArchiveConfirmTitle}
        body={labels.productCommissionArchiveConfirmBody}
        confirmLabel={labels.productActionArchive}
        cancelLabel={labels.cancel}
        busy={archiving}
        onConfirm={() => void archiveProduct()}
        onCancel={() => setArchiveId(null)}
      />
    </div>
  );
}
