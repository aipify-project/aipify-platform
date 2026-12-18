/**
 * Project seller/commission terms facts from Core rules and configured rates.
 * Never invent amounts. Qualification timeline comes from commission-rules Core.
 * Tenant-specific rates come only from configured product/variant commission rows.
 */

import { qualifyFixedCommission } from "@/lib/product-catalog/commission-rules";
import { decodeCommissionAdminTermsNotes } from "@/lib/product-catalog/commission-admin-terms";
import type { PartnerVariantCommissionSlot } from "@/lib/product-catalog/partner-variant-commission-read";
import type { ProductBillingInterval } from "@/lib/product-catalog/variants";
import type { MerchantProductVariantsState } from "@/lib/sales-partner-commercial-product/merchant-product-variants";
import {
  fillCommissionTermsCopy,
  getCommissionTermsCopy,
} from "./commission-terms-copy";
import type {
  CommissionTermsGenerationFacts,
  CommissionTermsRateGap,
} from "./commission-terms-generate";

export type MerchantCommissionFactRow = {
  productName: string;
  currency: string;
  mode: "fixed" | "percent";
  fixedAmountMajor: number | null;
  percentRate: number | null;
  earningTrigger:
    | "first_confirmed_payment"
    | "second_distinct_paid_period"
    | "every_qualifying_payment";
  publicationStatus: string;
  isSubscriptionProduct: boolean;
  variants?: MerchantProductVariantsState | null;
};

function triggerLabel(
  trigger: MerchantCommissionFactRow["earningTrigger"],
  locale: string,
): string {
  const copy = getCommissionTermsCopy(locale);
  if (trigger === "second_distinct_paid_period") return copy.triggerSecond;
  if (trigger === "every_qualifying_payment") return copy.triggerEvery;
  return copy.triggerFirst;
}

function formatAmount(value: number): string {
  return value.toFixed(2);
}

/** Human-readable Core qualification — shared program rules, not tenant hardcodes. */
export function coreMonthlyQualificationRuleText(locale = "en"): string {
  const first = qualifyFixedCommission({
    interval: "month",
    event: "first_confirmed_payment",
    paymentCaptured: true,
  });
  const second = qualifyFixedCommission({
    interval: "month",
    event: "second_confirmed_paid_period",
    paymentCaptured: true,
  });
  if (
    first.action === "register_pending" &&
    second.action === "accrue" &&
    second.reason === "monthly_after_second_paid_period"
  ) {
    return getCommissionTermsCopy(locale).monthlyRule;
  }
  return `Monthly qualification follows Core commission rules (${first.action}/${second.action}).`;
}

export function coreAnnualQualificationRuleText(locale = "en"): string {
  const annual = qualifyFixedCommission({
    interval: "year",
    event: "first_confirmed_payment",
    paymentCaptured: true,
  });
  if (annual.action === "accrue" && annual.reason === "annual_on_first_paid_year") {
    return getCommissionTermsCopy(locale).annualRule;
  }
  return `Annual qualification follows Core commission rules (${annual.action}).`;
}

export function coreOneTimeCommissionOnlyFromRules(): boolean {
  const renewal = qualifyFixedCommission({
    interval: "month",
    event: "renewal",
    paymentCaptured: true,
  });
  return renewal.action === "no_commission" && renewal.reason === "renewal_excluded";
}

export function coreFreeTrialQualifies(): boolean {
  const unpaid = qualifyFixedCommission({
    interval: "month",
    event: "first_confirmed_payment",
    paymentCaptured: false,
  });
  return !(unpaid.action === "no_commission" && unpaid.reason === "trial_or_unpaid");
}

function formatRateLine(input: {
  name: string;
  mode: "fixed" | "percent";
  percentRate: number | null;
  fixedAmountMajor: number | null;
  currency: string;
  earningTrigger: MerchantCommissionFactRow["earningTrigger"];
  locale: string;
}): string | null {
  const copy = getCommissionTermsCopy(input.locale);
  const trigger = triggerLabel(input.earningTrigger, input.locale);
  if (input.mode === "percent" && input.percentRate != null && Number.isFinite(input.percentRate)) {
    return fillCommissionTermsCopy(copy.percentOfNet, {
      name: input.name,
      rate: String(input.percentRate),
      trigger,
    });
  }
  if (
    input.mode === "fixed" &&
    input.fixedAmountMajor != null &&
    Number.isFinite(input.fixedAmountMajor)
  ) {
    return fillCommissionTermsCopy(copy.fixedAmount, {
      name: input.name,
      amount: formatAmount(input.fixedAmountMajor),
      currency: input.currency,
      trigger,
    });
  }
  return null;
}

export function formatMerchantRateSummary(
  row: MerchantCommissionFactRow,
  locale = "en",
): string | null {
  const summaries = formatMerchantRateSummaries(row, locale);
  return summaries[0] ?? null;
}

/** Product-level and variant-level configured rates. Never invents amounts. */
export function formatMerchantRateSummaries(
  row: MerchantCommissionFactRow,
  locale = "en",
): string[] {
  const name = row.productName.trim();
  if (!name) return [];
  if (row.publicationStatus !== "published") return [];

  const variants = row.variants?.variants.filter((variant) => variant.available) ?? [];
  if (variants.length > 0) {
    const fromVariants: string[] = [];
    for (const variant of variants) {
      const label = `${name} / ${variant.label.trim() || variant.variantKey}`;
      if (variant.commissionMode === "inherit") {
        const inherited = formatRateLine({
          name: label,
          mode: row.mode,
          percentRate: row.percentRate,
          fixedAmountMajor: row.fixedAmountMajor,
          currency: row.currency,
          earningTrigger: row.earningTrigger,
          locale,
        });
        if (inherited) fromVariants.push(inherited);
        continue;
      }
      const own = formatRateLine({
        name: label,
        mode: variant.commissionMode,
        percentRate: variant.percentRate,
        fixedAmountMajor: variant.fixedAmountMajor,
        currency: variant.currency || row.currency,
        earningTrigger: row.earningTrigger,
        locale,
      });
      if (own) fromVariants.push(own);
    }
    if (fromVariants.length > 0) return fromVariants;
  }

  const product = formatRateLine({
    name,
    mode: row.mode,
    percentRate: row.percentRate,
    fixedAmountMajor: row.fixedAmountMajor,
    currency: row.currency,
    earningTrigger: row.earningTrigger,
    locale,
  });
  return product ? [product] : [];
}

export function formatVariantSlotSummary(
  slot: PartnerVariantCommissionSlot,
  locale = "en",
): string | null {
  if (slot.status === "not_configured" || slot.status === "free_variant") return null;
  const interval = slot.billingInterval;
  const terms = decodeCommissionAdminTermsNotes(slot.notes, interval as ProductBillingInterval);
  const trigger =
    terms.qualification === "second_confirmed_paid_period"
      ? "second_distinct_paid_period"
      : "first_confirmed_payment";
  const label = `${slot.productKey}/${slot.variantKey}/${interval}`;
  if (slot.status === "percent" && slot.ratePct != null) {
    return formatRateLine({
      name: label,
      mode: "percent",
      percentRate: slot.ratePct,
      fixedAmountMajor: null,
      currency: slot.currency || "NOK",
      earningTrigger: trigger,
      locale,
    });
  }
  if (
    (slot.status === "fixed" || slot.status === "explicit_zero") &&
    slot.amountMajor != null
  ) {
    return formatRateLine({
      name: label,
      mode: "fixed",
      percentRate: null,
      fixedAmountMajor: slot.amountMajor,
      currency: slot.currency || "NOK",
      earningTrigger: trigger,
      locale,
    });
  }
  return null;
}

function rowHasConfiguredRate(row: MerchantCommissionFactRow): boolean {
  const variants = row.variants?.variants ?? [];
  if (variants.some((variant) => variant.available && variant.commissionMode !== "inherit")) {
    return variants.some((variant) => {
      if (!variant.available) return false;
      if (variant.commissionMode === "percent") {
        return variant.percentRate != null && Number.isFinite(variant.percentRate);
      }
      if (variant.commissionMode === "fixed") {
        return variant.fixedAmountMajor != null && Number.isFinite(variant.fixedAmountMajor);
      }
      return (
        (row.mode === "percent" && row.percentRate != null) ||
        (row.mode === "fixed" && row.fixedAmountMajor != null)
      );
    });
  }
  if (row.mode === "percent") return row.percentRate != null && Number.isFinite(row.percentRate);
  return row.fixedAmountMajor != null && Number.isFinite(row.fixedAmountMajor);
}

export function classifyMerchantRateGap(
  rows: readonly MerchantCommissionFactRow[],
): CommissionTermsRateGap {
  if (rows.length === 0) return "missing_products";
  const publishedWithRates = rows.filter(
    (row) => row.publicationStatus === "published" && rowHasConfiguredRate(row),
  );
  if (publishedWithRates.length > 0) return null;
  const unpublishedWithRates = rows.filter(
    (row) => row.publicationStatus !== "published" && rowHasConfiguredRate(row),
  );
  if (unpublishedWithRates.length > 0) return "unpublished_rates";
  return "unconfigured_rates";
}

/**
 * Build generation facts from Core program rules + configured commercial rows.
 * Company identity still required from org context. Rates must be configured —
 * empty rate lists leave variant_rates missing (clarification).
 */
export function projectCommissionTermsFactsFromCore(input: {
  sourceLocale: string;
  companyDisplayName: string | null;
  payingEntityName?: string | null;
  merchantRows?: readonly MerchantCommissionFactRow[];
  variantSlots?: readonly PartnerVariantCommissionSlot[];
  payoutPolicySummary?: string | null;
  refundPolicySummary?: string | null;
  rateGap?: CommissionTermsRateGap;
}): CommissionTermsGenerationFacts {
  const locale = input.sourceLocale;
  const copy = getCommissionTermsCopy(locale);
  const fromMerchant = (input.merchantRows ?? []).flatMap((row) =>
    formatMerchantRateSummaries(row, locale),
  );
  const fromSlots = (input.variantSlots ?? [])
    .map((slot) => formatVariantSlotSummary(slot, locale))
    .filter((row): row is string => Boolean(row));
  const variantRateSummaries = [...fromMerchant, ...fromSlots];
  const rateGap =
    input.rateGap !== undefined
      ? input.rateGap
      : variantRateSummaries.length > 0
        ? null
        : classifyMerchantRateGap(input.merchantRows ?? []);

  return {
    sourceLocale: locale,
    companyDisplayName: input.companyDisplayName,
    payingEntityName: input.payingEntityName ?? null,
    monthlyQualificationRule: coreMonthlyQualificationRuleText(locale),
    annualQualificationRule: coreAnnualQualificationRuleText(locale),
    variantRateSummaries,
    payoutPolicySummary: input.payoutPolicySummary ?? copy.defaultPayout,
    refundPolicySummary: input.refundPolicySummary ?? copy.defaultRefund,
    freeTrialQualifies: coreFreeTrialQualifies(),
    oneTimeCommissionOnly: coreOneTimeCommissionOnlyFromRules(),
    rateGap,
  };
}
