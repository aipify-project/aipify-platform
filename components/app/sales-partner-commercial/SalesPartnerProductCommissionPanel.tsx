"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED,
  defaultProductCommissionDraft,
  previewProductCommission,
  validateProductCommissionDraft,
  type ProductCommissionMode,
  type ProductCommissionRegisterDraft,
  type ProductEarningTrigger,
} from "@/lib/sales-partner-commercial-product/product-commission-register";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type ListRow = {
  id: string;
  draft: ProductCommissionRegisterDraft;
  mappingStatus: string;
};

type Props = { labels: SalesPartnerCommercialLabels };

export function SalesPartnerProductCommissionPanel({ labels }: Props) {
  const [rows, setRows] = useState<ListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ProductCommissionRegisterDraft>(defaultProductCommissionDraft());
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const preview = previewProductCommission(draft);

  async function reload() {
    setLoading(true);
    try {
      const res = await fetch("/api/app/sales-partner/product-commissions", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as { rows?: ListRow[] } | null;
      setRows(Array.isArray(data?.rows) ? data!.rows! : []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  function selectMode(mode: ProductCommissionMode) {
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

  async function onSave() {
    const validated = validateProductCommissionDraft(draft);
    if (!validated.ok) {
      setNotice(labels.productCommissionInvalid);
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/app/sales-partner/product-commissions", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated.value),
      });
      const data = (await res.json().catch(() => null)) as { persisted?: boolean } | null;
      if (data?.persisted === true) {
        setNotice(labels.productCommissionSaved);
        setEditing(false);
        setDraft(defaultProductCommissionDraft());
        await reload();
      } else {
        setNotice(labels.productCommissionSaveBlocked);
      }
    } finally {
      setSaving(false);
    }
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
      ) : rows.length === 0 ? (
        <section className={`${AppLayoutClasses.card} space-y-2`}>
          <AipifyStatusBadge kind="needs_attention" label={labels.productCommissionEmpty} />
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.productCommissionEmptyBody}
          </p>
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
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b last:border-0">
                  <td className="px-3 py-2">{row.draft.productName}</td>
                  <td className="px-3 py-2">
                    {row.draft.referencePriceMajor != null
                      ? `${row.draft.referencePriceMajor} ${row.draft.currency}`
                      : "—"}
                  </td>
                  <td className="px-3 py-2">
                    {row.draft.mode === "fixed"
                      ? `${row.draft.fixedAmountMajor ?? "—"} ${row.draft.currency}`
                      : `${row.draft.percentRate ?? "—"}%`}
                  </td>
                  <td className="px-3 py-2">{row.draft.earningTrigger}</td>
                  <td className="px-3 py-2">{row.mappingStatus}</td>
                  <td className="px-3 py-2">{row.draft.publicationStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!editing ? (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex min-h-10 items-center justify-center rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white shadow-sm hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
        >
          {labels.productCommissionAdd}
        </button>
      ) : (
        <section className={`${AppLayoutClasses.card} space-y-4`}>
          <h3 className="font-semibold">{labels.productCommissionFormTitle}</h3>

          <label className="block text-sm space-y-1">
            <span>{labels.productCommissionColName}</span>
            <input
              value={draft.productName}
              onChange={(e) => setDraft((p) => ({ ...p, productName: e.target.value }))}
              className="w-full rounded-xl border px-3 py-2"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm space-y-1">
              <span>{labels.productCommissionColPrice}</span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={draft.referencePriceMajor ?? ""}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    referencePriceMajor: e.target.value === "" ? null : Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border px-3 py-2"
              />
            </label>
            <label className="text-sm space-y-1">
              <span>{labels.commissionRuleCurrency}</span>
              <input
                value={draft.currency}
                onChange={(e) => setDraft((p) => ({ ...p, currency: e.target.value }))}
                className="w-full rounded-xl border px-3 py-2"
                maxLength={3}
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            {(["fixed", "percent"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => selectMode(mode)}
                className={`rounded-xl px-4 py-3 text-sm font-medium ${
                  draft.mode === mode
                    ? "border-2 border-emerald-500 bg-white"
                    : "border border-[color:var(--aipify-border)] bg-white"
                }`}
              >
                {mode === "fixed" ? labels.commissionRuleFixed : labels.commissionRulePercent}
              </button>
            ))}
          </div>

          {draft.mode === "fixed" ? (
            <label className="block text-sm space-y-1 max-w-xs">
              <span>{labels.commissionRuleAmount}</span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={draft.fixedAmountMajor ?? ""}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    fixedAmountMajor: e.target.value === "" ? null : Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border px-3 py-2"
              />
            </label>
          ) : (
            <label className="block text-sm space-y-1 max-w-xs">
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
                className="w-full rounded-xl border px-3 py-2"
              />
            </label>
          )}

          <div className="flex flex-wrap gap-2">
            {(
              [
                "first_confirmed_payment",
                "second_distinct_paid_period",
                "every_qualifying_payment",
              ] as const
            ).map((trigger) => (
              <button
                key={trigger}
                type="button"
                onClick={() => selectTrigger(trigger)}
                className={`rounded-xl px-3 py-2 text-sm ${
                  draft.earningTrigger === trigger
                    ? "border-2 border-emerald-500 bg-white"
                    : "border border-[color:var(--aipify-border)] bg-white"
                }`}
              >
                {labels.productCommissionTriggers[trigger]}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm space-y-1">
              <span>{labels.productCommissionProvider}</span>
              <input
                value={draft.providerNamespace ?? ""}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    providerNamespace: e.target.value.trim() ? e.target.value : null,
                  }))
                }
                className="w-full rounded-xl border px-3 py-2"
              />
            </label>
            <label className="text-sm space-y-1">
              <span>{labels.productCommissionExternalProduct}</span>
              <input
                value={draft.externalProductId ?? ""}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    externalProductId: e.target.value.trim() ? e.target.value : null,
                  }))
                }
                className="w-full rounded-xl border px-3 py-2"
              />
            </label>
            <label className="text-sm space-y-1">
              <span>{labels.productCommissionExternalVariant}</span>
              <input
                value={draft.externalVariantId ?? ""}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    externalVariantId: e.target.value.trim() ? e.target.value : null,
                  }))
                }
                className="w-full rounded-xl border px-3 py-2"
              />
            </label>
          </div>

          <label className="block text-sm space-y-1">
            <span>{labels.productCommissionSalesPage}</span>
            <input
              value={draft.salesPageUrl ?? ""}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  salesPageUrl: e.target.value.trim() ? e.target.value : null,
                }))
              }
              className="w-full rounded-xl border px-3 py-2"
              placeholder="https://"
            />
          </label>

          <p className="text-xs text-[color:var(--aipify-text-muted)]">
            {labels.productCommissionPreviewHint}
          </p>
          {preview.sellerCommissionMajor != null ? (
            <p className="text-sm">
              {labels.productCommissionPreview
                .replace("{commission}", String(preview.sellerCommissionMajor))
                .replace("{remaining}", String(preview.remainingAfterCommissionMajor ?? "—"))
                .replace("{currency}", draft.currency)}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving || !PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED}
              onClick={() => void onSave()}
              className="inline-flex min-h-10 items-center justify-center rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white shadow-sm disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {labels.save}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setDraft(defaultProductCommissionDraft());
                setNotice(null);
              }}
              className="rounded-xl border px-4 py-2 text-sm"
            >
              {labels.cancel}
            </button>
          </div>
          {!PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED ? (
            <p className="text-xs text-[color:var(--aipify-text-muted)]">
              {labels.productCommissionSaveBlocked}
            </p>
          ) : null}
        </section>
      )}

      {notice ? <p className="text-sm text-[color:var(--aipify-text-secondary)]">{notice}</p> : null}
    </div>
  );
}
