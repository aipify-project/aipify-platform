"use client";

/**
 * One billing-interval commission card for the shared ProductCommissionAdminModal.
 * Shows only fields relevant to the selected model. Preview uses pale green summary.
 */

import {
  emptyVariantCommissionRule,
  normalizeVariantCommissionRule,
  previewVariantCommissionExVat,
  type VariantIntervalCommissionRule,
} from "@/lib/product-catalog/variant-commission";
import {
  decodeCommissionAdminTermsNotes,
  defaultCommissionAdminTerms,
  encodeCommissionAdminTermsNotes,
  type CommissionAdminTerms,
  type CommissionFrequency,
  type CommissionQualificationTrigger,
} from "@/lib/product-catalog/commission-admin-terms";
import type { ProductBillingInterval } from "@/lib/product-catalog/variants";

export type ProductCommissionIntervalCardLabels = {
  customerPrice: string;
  modelLabel: string;
  modelFixed: string;
  modelPercent: string;
  modelNone: string;
  amountFixed: string;
  ratePercent: string;
  percentBasis: string;
  frequencyLabel: string;
  frequencyOneTime: string;
  frequencyRecurring: string;
  qualificationLabel: string;
  qualificationFirst: string;
  qualificationSecond: string;
  recurringDurationLabel: string;
  recurringOngoing: string;
  recurringPeriods: string;
  preview: string;
  previewInactive: string;
  notConfigured: string;
  configure: string;
  clearConfiguration: string;
  exVat: string;
  refundsNote: string;
};

export type IntervalCommissionDraft = {
  rule: VariantIntervalCommissionRule | null;
  terms: CommissionAdminTerms;
};

export function draftFromRule(
  rule: VariantIntervalCommissionRule | null | undefined,
  interval: ProductBillingInterval,
): IntervalCommissionDraft {
  return {
    rule: rule ?? null,
    terms: decodeCommissionAdminTermsNotes(rule?.adminNotes, interval),
  };
}

function withEncodedTerms(
  rule: VariantIntervalCommissionRule,
  terms: CommissionAdminTerms,
): VariantIntervalCommissionRule {
  return {
    ...rule,
    adminNotes: encodeCommissionAdminTermsNotes(terms),
  };
}

export function ProductCommissionIntervalCard({
  interval,
  title,
  currency,
  priceAmountMajor,
  value,
  labels,
  onChange,
  fieldId,
  showSecondPaymentTrigger,
}: {
  interval: ProductBillingInterval;
  title: string;
  currency: string;
  priceAmountMajor: number | null;
  value: IntervalCommissionDraft;
  labels: ProductCommissionIntervalCardLabels;
  onChange: (next: IntervalCommissionDraft) => void;
  fieldId: string;
  /** Monthly subscriptions may qualify on first or second paid period. */
  showSecondPaymentTrigger: boolean;
}) {
  const radioName = `commission-admin-model-${fieldId}`;
  const freqName = `commission-admin-freq-${fieldId}`;
  const qualName = `commission-admin-qual-${fieldId}`;

  if (value.rule == null) {
    return (
      <div
        className="space-y-3 rounded-2xl border border-dashed border-[color:var(--aipify-border)] bg-white/70 p-4"
        data-interval={interval}
        data-commission-state="not_configured"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{title}</p>
            <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.customerPrice}:{" "}
              {priceAmountMajor != null
                ? formatMoney(priceAmountMajor, currency)
                : labels.notConfigured}
            </p>
          </div>
        </div>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.notConfigured}</p>
        <button
          type="button"
          className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-1.5 text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
          onClick={() =>
            onChange({
              rule: withEncodedTerms(emptyVariantCommissionRule(currency), value.terms),
              terms: value.terms,
            })
          }
        >
          {labels.configure}
        </button>
      </div>
    );
  }

  const rule = normalizeVariantCommissionRule(value.rule, currency);
  const terms = value.terms;
  const uiModel: "fixed" | "percent" | "none" = !rule.active
    ? "none"
    : rule.model === "percent"
      ? "percent"
      : "fixed";
  const preview = previewVariantCommissionExVat({ rule, priceAmountMajor });

  function setRule(next: VariantIntervalCommissionRule, nextTerms = terms) {
    onChange({
      rule: withEncodedTerms(
        normalizeVariantCommissionRule(next, currency),
        nextTerms,
      ),
      terms: nextTerms,
    });
  }

  function setTerms(nextTerms: CommissionAdminTerms) {
    setRule(rule, nextTerms);
  }

  return (
    <div
      className="space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-4 shadow-sm"
      data-interval={interval}
      data-commission-state="configured"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{title}</p>
          <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.customerPrice}:{" "}
            {priceAmountMajor != null
              ? `${formatMoney(priceAmountMajor, currency)} (${labels.exVat})`
              : labels.notConfigured}
          </p>
        </div>
        <button
          type="button"
          className="text-xs font-semibold text-[color:var(--aipify-text-secondary)] underline"
          onClick={() =>
            onChange({
              rule: null,
              terms: defaultCommissionAdminTerms(interval),
            })
          }
        >
          {labels.clearConfiguration}
        </button>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-[color:var(--aipify-text-primary)]">
          {labels.modelLabel}
        </legend>
        <div className="flex flex-wrap gap-3 text-sm">
          {(
            [
              ["fixed", labels.modelFixed],
              ["percent", labels.modelPercent],
              ["none", labels.modelNone],
            ] as const
          ).map(([id, label]) => (
            <label key={id} className="inline-flex items-center gap-2">
              <input
                type="radio"
                name={radioName}
                checked={uiModel === id}
                onChange={() => {
                  if (id === "none") {
                    setRule({ ...rule, active: false, model: "fixed", amountMajor: 0, ratePct: null });
                    return;
                  }
                  if (id === "percent") {
                    setRule({
                      ...rule,
                      active: true,
                      model: "percent",
                      ratePct: rule.ratePct ?? 0,
                      amountMajor: null,
                    });
                    return;
                  }
                  setRule({
                    ...rule,
                    active: true,
                    model: "fixed",
                    amountMajor: rule.amountMajor ?? 0,
                    ratePct: null,
                  });
                }}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {uiModel === "fixed" ? (
        <label className="block text-sm">
          <span className="font-medium">{labels.amountFixed}</span>
          <input
            type="number"
            min={0}
            step="0.01"
            value={rule.amountMajor ?? 0}
            onChange={(event) =>
              setRule({
                ...rule,
                amountMajor:
                  event.target.value.trim() === "" ? 0 : Number(event.target.value),
              })
            }
            className="mt-1 w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
          />
        </label>
      ) : null}

      {uiModel === "percent" ? (
        <label className="block text-sm">
          <span className="font-medium">{labels.ratePercent}</span>
          <input
            type="number"
            min={0}
            max={100}
            step="0.01"
            value={rule.ratePct ?? 0}
            onChange={(event) =>
              setRule({
                ...rule,
                ratePct:
                  event.target.value.trim() === "" ? 0 : Number(event.target.value),
              })
            }
            className="mt-1 w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
          />
          <span className="mt-1 block text-xs text-[color:var(--aipify-text-secondary)]">
            {labels.percentBasis}
          </span>
        </label>
      ) : null}

      {uiModel !== "none" ? (
        <>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{labels.frequencyLabel}</legend>
            <div className="flex flex-wrap gap-3 text-sm">
              {(
                [
                  ["one_time", labels.frequencyOneTime],
                  ["recurring", labels.frequencyRecurring],
                ] as const
              ).map(([id, label]) => (
                <label key={id} className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name={freqName}
                    checked={terms.frequency === id}
                    onChange={() => {
                      const frequency = id as CommissionFrequency;
                      setTerms({
                        ...terms,
                        frequency,
                        recurringDuration:
                          frequency === "recurring"
                            ? terms.recurringDuration ?? "ongoing"
                            : null,
                      });
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{labels.qualificationLabel}</legend>
            <div className="flex flex-wrap gap-3 text-sm">
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name={qualName}
                  checked={terms.qualification === "first_confirmed_payment"}
                  onChange={() =>
                    setTerms({
                      ...terms,
                      qualification: "first_confirmed_payment" as CommissionQualificationTrigger,
                    })
                  }
                />
                {labels.qualificationFirst}
              </label>
              {showSecondPaymentTrigger ? (
                <label className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name={qualName}
                    checked={terms.qualification === "second_confirmed_paid_period"}
                    onChange={() =>
                      setTerms({
                        ...terms,
                        qualification: "second_confirmed_paid_period",
                      })
                    }
                  />
                  {labels.qualificationSecond}
                </label>
              ) : null}
            </div>
          </fieldset>

          {terms.frequency === "recurring" ? (
            <label className="block text-sm">
              <span className="font-medium">{labels.recurringDurationLabel}</span>
              <select
                className="mt-1 w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                value={
                  terms.recurringDuration === "ongoing" || terms.recurringDuration == null
                    ? "ongoing"
                    : String(terms.recurringDuration)
                }
                onChange={(event) => {
                  const raw = event.target.value;
                  setTerms({
                    ...terms,
                    recurringDuration:
                      raw === "ongoing" ? "ongoing" : Math.max(1, Number(raw) || 1),
                  });
                }}
              >
                <option value="ongoing">{labels.recurringOngoing}</option>
                {[3, 6, 12, 24].map((n) => (
                  <option key={n} value={String(n)}>
                    {labels.recurringPeriods.replace("{count}", String(n))}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </>
      ) : null}

      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-950">
        {uiModel === "none" || preview.inactive
          ? labels.previewInactive
          : preview.amountMajor == null
            ? labels.preview
            : `${labels.preview}: ${formatMoney(preview.amountMajor, preview.currency ?? currency)}`}
      </div>
      <p className="text-xs text-[color:var(--aipify-text-secondary)]">{labels.refundsNote}</p>
    </div>
  );
}

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}
