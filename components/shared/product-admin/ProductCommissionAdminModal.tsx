"use client";

/**
 * Shared product commission administration modal.
 * Platform product register + commission rates + merchant product admin reuse this.
 * Persists via Agent 1 Core writer (variants API) — never a second engine.
 */

import { useCallback, useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AipifyOverlayZIndex } from "@/lib/design/overlay-layer";
import type { ProductVariantDefinition } from "@/lib/product-catalog/variants";
import {
  draftFromRule,
  ProductCommissionIntervalCard,
  type IntervalCommissionDraft,
  type ProductCommissionIntervalCardLabels,
} from "@/components/shared/product-admin/ProductCommissionIntervalCard";
import { encodeCommissionAdminTermsNotes } from "@/lib/product-catalog/commission-admin-terms";
import type { VariantIntervalCommissionRule } from "@/lib/product-catalog/variant-commission";

export type ProductCommissionAdminModalLabels = ProductCommissionIntervalCardLabels & {
  title: string;
  close: string;
  save: string;
  saving: string;
  saveSuccess: string;
  saveError: string;
  loadError: string;
  noVariants: string;
  statusConfigured: string;
  statusNeedsSetup: string;
  statusPartial: string;
  intervalMonth: string;
  intervalYear: string;
  intervalOneTime: string;
  packagesHeading: string;
  settlementNote: string;
  earnedVsPayoutNote: string;
  legacyNote: string;
};

export type ProductCommissionAdminModalProps = {
  open: boolean;
  onClose: () => void;
  productKey: string;
  productTitle: string;
  sku?: string | null;
  logoSrc?: string | null;
  locale: string;
  labels: ProductCommissionAdminModalLabels;
  /** Platform privileged variants API by default. */
  variantsGetUrl?: string;
  variantsPostUrl?: string;
  /** Optional merchant/custom load — when set, skips variantsGetUrl. */
  loadVariants?: () => Promise<{
    ok: boolean;
    variants?: ProductVariantDefinition[];
    error?: string;
  }>;
  /** Optional merchant/custom save — when set, skips variantsPostUrl. */
  saveVariants?: (
    variants: ProductVariantDefinition[],
  ) => Promise<{ ok: boolean; error?: string }>;
  onSaved?: () => void;
};

type VariantDraftState = {
  variant: ProductVariantDefinition;
  month: IntervalCommissionDraft;
  year: IntervalCommissionDraft;
  oneTime: IntervalCommissionDraft;
};

function applyDraftToPrice(
  price: ProductVariantDefinition["monthlyPrice"],
  draft: IntervalCommissionDraft,
  interval: "month" | "year" | "one_time",
): ProductVariantDefinition["monthlyPrice"] {
  if (!price) {
    if (!draft.rule) return null;
    return {
      currency: draft.rule.currency,
      amountMajor: null,
      amountMinor: null,
      interval,
      vatLabel: "exclusive",
      providerPriceId: null,
      purchasable: false,
      commission: withNotes(draft.rule, draft),
    };
  }
  return {
    ...price,
    interval,
    commission: draft.rule ? withNotes(draft.rule, draft) : null,
  };
}

function withNotes(
  rule: VariantIntervalCommissionRule,
  draft: IntervalCommissionDraft,
): VariantIntervalCommissionRule {
  return {
    ...rule,
    adminNotes: encodeCommissionAdminTermsNotes(draft.terms),
  };
}

function configurationStatus(
  drafts: VariantDraftState[],
): "configured" | "needs_setup" | "partial" {
  let configured = 0;
  let slots = 0;
  for (const d of drafts) {
    const checks: Array<{ price: unknown; rule: unknown }> = [
      { price: d.variant.monthlyPrice, rule: d.month.rule },
      { price: d.variant.yearlyPrice, rule: d.year.rule },
      { price: d.variant.oneTimePrice, rule: d.oneTime.rule },
    ];
    for (const c of checks) {
      if (c.price == null) continue;
      slots += 1;
      if (c.rule != null) configured += 1;
    }
  }
  if (slots === 0) return "needs_setup";
  if (configured === 0) return "needs_setup";
  if (configured >= slots) return "configured";
  return "partial";
}

export function ProductCommissionAdminModal({
  open,
  onClose,
  productKey,
  productTitle,
  sku,
  logoSrc,
  locale: _locale,
  labels,
  variantsGetUrl = "/api/platform/sellers/products/variants",
  variantsPostUrl = "/api/platform/sellers/products/variants",
  loadVariants,
  saveVariants,
  onSaved,
}: ProductCommissionAdminModalProps) {
  const titleId = useId();
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [drafts, setDrafts] = useState<VariantDraftState[]>([]);
  const [activeVariantKey, setActiveVariantKey] = useState<string | null>(null);
  const [savePhase, setSavePhase] = useState<"idle" | "saving" | "success" | "error">("idle");
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  const load = useCallback(async () => {
    setPhase("loading");
    setSavePhase("idle");
    setErrorDetail(null);
    try {
      let variants: ProductVariantDefinition[] = [];
      if (loadVariants) {
        const loaded = await loadVariants();
        if (!loaded.ok) {
          setPhase("error");
          setErrorDetail(loaded.error ?? labels.loadError);
          setDrafts([]);
          return;
        }
        variants = Array.isArray(loaded.variants) ? loaded.variants : [];
      } else {
        const res = await fetch(
          `${variantsGetUrl}?product_key=${encodeURIComponent(productKey)}`,
          { cache: "no-store", credentials: "same-origin" },
        );
        const body = (await res.json().catch(() => null)) as {
          found?: boolean;
          variants?: ProductVariantDefinition[];
          error?: string;
        } | null;
        if (!res.ok || !body?.found) {
          setPhase("error");
          setErrorDetail(body?.error ?? labels.loadError);
          setDrafts([]);
          return;
        }
        variants = Array.isArray(body.variants) ? body.variants : [];
      }
      const next: VariantDraftState[] = variants.map((variant) => ({
        variant,
        month: draftFromRule(variant.monthlyPrice?.commission, "month"),
        year: draftFromRule(variant.yearlyPrice?.commission, "year"),
        oneTime: draftFromRule(variant.oneTimePrice?.commission, "one_time"),
      }));
      setDrafts(next);
      setActiveVariantKey(next[0]?.variant.variantKey ?? null);
      setPhase("ready");
    } catch {
      setPhase("error");
      setErrorDetail(labels.loadError);
      setDrafts([]);
    }
  }, [labels.loadError, loadVariants, productKey, variantsGetUrl]);

  useEffect(() => {
    if (!open) return;
    void load();
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  async function onSave() {
    setSavePhase("saving");
    setErrorDetail(null);
    try {
      const variants = drafts.map((d) => {
        const hasOneTimeOnly =
          d.variant.oneTimePrice != null &&
          d.variant.monthlyPrice == null &&
          d.variant.yearlyPrice == null;
        return {
          ...d.variant,
          monthlyPrice: hasOneTimeOnly
            ? null
            : applyDraftToPrice(d.variant.monthlyPrice, d.month, "month"),
          yearlyPrice: hasOneTimeOnly
            ? null
            : applyDraftToPrice(d.variant.yearlyPrice, d.year, "year"),
          oneTimePrice: applyDraftToPrice(d.variant.oneTimePrice, d.oneTime, "one_time"),
        };
      });

      if (saveVariants) {
        const saved = await saveVariants(variants);
        if (!saved.ok) {
          setSavePhase("error");
          setErrorDetail(saved.error ?? labels.saveError);
          return;
        }
      } else {
        const res = await fetch(variantsPostUrl, {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ product_key: productKey, variants }),
        });
        const body = (await res.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
        } | null;
        if (!res.ok || !body?.ok) {
          setSavePhase("error");
          setErrorDetail(body?.error ?? labels.saveError);
          return;
        }
      }
      setSavePhase("success");
      onSaved?.();
      await load();
    } catch {
      setSavePhase("error");
      setErrorDetail(labels.saveError);
    }
  }

  if (!open || typeof document === "undefined") return null;

  const active = drafts.find((d) => d.variant.variantKey === activeVariantKey) ?? drafts[0];
  const status = configurationStatus(drafts);
  const statusLabel =
    status === "configured"
      ? labels.statusConfigured
      : status === "partial"
        ? labels.statusPartial
        : labels.statusNeedsSetup;
  const statusKind =
    status === "configured"
      ? "completed"
      : status === "partial"
        ? "needs_attention"
        : "information";

  const dialog = (
    <div
      className="fixed inset-0 flex items-end justify-center p-3 sm:items-center sm:p-6"
      style={{ zIndex: AipifyOverlayZIndex.companionNested }}
      role="presentation"
    >
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/30 backdrop-blur-[1px]"
        aria-label={labels.close}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[92vh] w-full max-w-[1080px] flex-col overflow-hidden rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-canvas,#F7F6F3)] shadow-2xl"
      >
        <header className="flex shrink-0 items-start gap-3 border-b border-[color:var(--aipify-border)] bg-white px-4 py-4 sm:px-6">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[color:var(--aipify-border)] bg-[#F0EAFE]">
            {logoSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoSrc} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="text-sm font-semibold text-[color:var(--aipify-companion-purple)]">
                {(productTitle || "?").trim().slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="truncate text-lg font-semibold text-[color:var(--aipify-text-primary)]"
            >
              {productTitle || labels.title}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {sku ? (
                <span className="font-mono text-xs text-[color:var(--aipify-text-muted)]">{sku}</span>
              ) : (
                <span className="font-mono text-xs text-[color:var(--aipify-text-muted)]">
                  {productKey}
                </span>
              )}
              <AipifyStatusBadge kind={statusKind} label={statusLabel} />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[color:var(--aipify-border)] text-[color:var(--aipify-text-secondary)] hover:bg-slate-50"
            aria-label={labels.close}
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {phase === "loading" ? (
            <div className="flex justify-center py-16">
              <AipifyLoader centered />
            </div>
          ) : null}

          {phase === "error" ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-950">
              {errorDetail || labels.loadError}
            </div>
          ) : null}

          {phase === "ready" && drafts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[color:var(--aipify-border)] bg-white p-5">
              <p className="text-sm font-semibold">{labels.noVariants}</p>
            </div>
          ) : null}

          {phase === "ready" && drafts.length > 0 ? (
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
                  {labels.packagesHeading}
                </p>
                <div className="flex flex-wrap gap-2" role="tablist">
                  {drafts.map((d) => {
                    const selected = d.variant.variantKey === (active?.variant.variantKey ?? "");
                    const label =
                      d.variant.customerLabel?.trim() ||
                      d.variant.adminName?.trim() ||
                      d.variant.variantKey;
                    return (
                      <button
                        key={d.variant.variantKey}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        className={`inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-semibold ${
                          selected
                            ? "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-600"
                            : "border border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-secondary)]"
                        }`}
                        onClick={() => setActiveVariantKey(d.variant.variantKey)}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {active ? (
                <div className="space-y-4">
                  {active.variant.oneTimePrice != null &&
                  active.variant.monthlyPrice == null &&
                  active.variant.yearlyPrice == null ? (
                    <ProductCommissionIntervalCard
                      interval="one_time"
                      title={labels.intervalOneTime}
                      currency={active.variant.oneTimePrice.currency || "NOK"}
                      priceAmountMajor={active.variant.oneTimePrice.amountMajor}
                      value={active.oneTime}
                      labels={labels}
                      fieldId={`${active.variant.variantKey}-one_time`}
                      showSecondPaymentTrigger={false}
                      onChange={(next) =>
                        setDrafts((prev) =>
                          prev.map((d) =>
                            d.variant.variantKey === active.variant.variantKey
                              ? { ...d, oneTime: next }
                              : d,
                          ),
                        )
                      }
                    />
                  ) : (
                    <div className="grid gap-4 lg:grid-cols-2">
                      {active.variant.monthlyPrice != null ? (
                        <ProductCommissionIntervalCard
                          interval="month"
                          title={labels.intervalMonth}
                          currency={active.variant.monthlyPrice.currency || "NOK"}
                          priceAmountMajor={active.variant.monthlyPrice.amountMajor}
                          value={active.month}
                          labels={labels}
                          fieldId={`${active.variant.variantKey}-month`}
                          showSecondPaymentTrigger
                          onChange={(next) =>
                            setDrafts((prev) =>
                              prev.map((d) =>
                                d.variant.variantKey === active.variant.variantKey
                                  ? { ...d, month: next }
                                  : d,
                              ),
                            )
                          }
                        />
                      ) : null}
                      {active.variant.yearlyPrice != null ? (
                        <ProductCommissionIntervalCard
                          interval="year"
                          title={labels.intervalYear}
                          currency={active.variant.yearlyPrice.currency || "NOK"}
                          priceAmountMajor={active.variant.yearlyPrice.amountMajor}
                          value={active.year}
                          labels={labels}
                          fieldId={`${active.variant.variantKey}-year`}
                          showSecondPaymentTrigger={false}
                          onChange={(next) =>
                            setDrafts((prev) =>
                              prev.map((d) =>
                                d.variant.variantKey === active.variant.variantKey
                                  ? { ...d, year: next }
                                  : d,
                              ),
                            )
                          }
                        />
                      ) : null}
                    </div>
                  )}

                  {active.variant.oneTimePrice != null &&
                  (active.variant.monthlyPrice != null || active.variant.yearlyPrice != null) ? (
                    <ProductCommissionIntervalCard
                      interval="one_time"
                      title={labels.intervalOneTime}
                      currency={active.variant.oneTimePrice.currency || "NOK"}
                      priceAmountMajor={active.variant.oneTimePrice.amountMajor}
                      value={active.oneTime}
                      labels={labels}
                      fieldId={`${active.variant.variantKey}-one_time`}
                      showSecondPaymentTrigger={false}
                      onChange={(next) =>
                        setDrafts((prev) =>
                          prev.map((d) =>
                            d.variant.variantKey === active.variant.variantKey
                              ? { ...d, oneTime: next }
                              : d,
                          ),
                        )
                      }
                    />
                  ) : null}
                </div>
              ) : null}

              <div className="space-y-1 text-xs text-[color:var(--aipify-text-secondary)]">
                <p>{labels.settlementNote}</p>
                <p>{labels.earnedVsPayoutNote}</p>
                <p>{labels.legacyNote}</p>
              </div>
            </div>
          ) : null}
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[color:var(--aipify-border)] bg-white px-4 py-3 sm:px-6">
          <div className="text-sm" role="status">
            {savePhase === "success" ? (
              <span className="text-emerald-700">{labels.saveSuccess}</span>
            ) : null}
            {savePhase === "error" ? (
              <span className="text-rose-700">{errorDetail || labels.saveError}</span>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] px-4 text-sm font-semibold"
            >
              {labels.close}
            </button>
            <button
              type="button"
              disabled={phase !== "ready" || savePhase === "saving" || drafts.length === 0}
              onClick={() => void onSave()}
              className="inline-flex min-h-10 items-center rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              {savePhase === "saving" ? labels.saving : labels.save}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );

  return createPortal(dialog, document.body);
}

/** Build modal labels from platform sellers live dictionary when available. */
export function buildProductCommissionAdminModalLabels(input: {
  title?: string;
  close?: string;
  save?: string;
  saving?: string;
  saveSuccess?: string;
  saveError?: string;
  loadError?: string;
  noVariants?: string;
  statusConfigured?: string;
  statusNeedsSetup?: string;
  statusPartial?: string;
  intervalMonth?: string;
  intervalYear?: string;
  intervalOneTime?: string;
  packagesHeading?: string;
  settlementNote?: string;
  earnedVsPayoutNote?: string;
  legacyNote?: string;
  customerPrice?: string;
  modelLabel?: string;
  modelFixed?: string;
  modelPercent?: string;
  modelNone?: string;
  amountFixed?: string;
  ratePercent?: string;
  percentBasis?: string;
  frequencyLabel?: string;
  frequencyOneTime?: string;
  frequencyRecurring?: string;
  qualificationLabel?: string;
  qualificationFirst?: string;
  qualificationSecond?: string;
  recurringDurationLabel?: string;
  recurringOngoing?: string;
  recurringPeriods?: string;
  preview?: string;
  previewInactive?: string;
  notConfigured?: string;
  configure?: string;
  clearConfiguration?: string;
  exVat?: string;
  refundsNote?: string;
}): ProductCommissionAdminModalLabels {
  return {
    title: input.title ?? "Commission",
    close: input.close ?? "Close",
    save: input.save ?? "Save",
    saving: input.saving ?? "Saving…",
    saveSuccess: input.saveSuccess ?? "Commission terms saved.",
    saveError: input.saveError ?? "Could not save commission terms.",
    loadError: input.loadError ?? "Could not load product commission data.",
    noVariants: input.noVariants ?? "No packages are configured for this product yet.",
    statusConfigured: input.statusConfigured ?? "Configured",
    statusNeedsSetup: input.statusNeedsSetup ?? "Needs setup",
    statusPartial: input.statusPartial ?? "Partially configured",
    intervalMonth: input.intervalMonth ?? "Monthly",
    intervalYear: input.intervalYear ?? "Annual",
    intervalOneTime: input.intervalOneTime ?? "One-time purchase",
    packagesHeading: input.packagesHeading ?? "Packages",
    settlementNote:
      input.settlementNote ??
      "Settlement and payout timing follow your company seller settings.",
    earnedVsPayoutNote:
      input.earnedVsPayoutNote ??
      "Commission earned is distinct from amounts eligible for payout and already paid.",
    legacyNote:
      input.legacyNote ??
      "Legacy product-level rates are not copied into variants automatically.",
    customerPrice: input.customerPrice ?? "Customer price",
    modelLabel: input.modelLabel ?? "Commission model",
    modelFixed: input.modelFixed ?? "Fixed amount",
    modelPercent: input.modelPercent ?? "Percentage",
    modelNone: input.modelNone ?? "No commission",
    amountFixed: input.amountFixed ?? "Commission amount",
    ratePercent: input.ratePercent ?? "Commission percentage",
    percentBasis:
      input.percentBasis ??
      "Calculated on the actual paid net amount excluding VAT, after discounts.",
    frequencyLabel: input.frequencyLabel ?? "Commission frequency",
    frequencyOneTime: input.frequencyOneTime ?? "One-time",
    frequencyRecurring: input.frequencyRecurring ?? "Recurring",
    qualificationLabel: input.qualificationLabel ?? "Qualification trigger",
    qualificationFirst: input.qualificationFirst ?? "First confirmed payment",
    qualificationSecond: input.qualificationSecond ?? "Second confirmed paid period",
    recurringDurationLabel: input.recurringDurationLabel ?? "Recurring duration",
    recurringOngoing: input.recurringOngoing ?? "Ongoing while subscription is active",
    recurringPeriods: input.recurringPeriods ?? "{count} periods",
    preview: input.preview ?? "Calculated commission",
    previewInactive: input.previewInactive ?? "No commission will be earned",
    notConfigured: input.notConfigured ?? "Not configured",
    configure: input.configure ?? "Configure commission",
    clearConfiguration: input.clearConfiguration ?? "Clear configuration",
    exVat: input.exVat ?? "ex VAT",
    refundsNote:
      input.refundsNote ??
      "Refunds, cancellations and chargebacks may reverse or hold commission per settlement rules.",
  };
}
