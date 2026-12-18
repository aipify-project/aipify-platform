/**
 * Project seller/commission terms facts from Core rules and configured rates.
 * Never invent amounts. Qualification timeline comes from commission-rules Core.
 * Tenant-specific rates come only from configured product/variant commission rows.
 */

import { qualifyFixedCommission } from "@/lib/product-catalog/commission-rules";
import { decodeCommissionAdminTermsNotes } from "@/lib/product-catalog/commission-admin-terms";
import type { PartnerVariantCommissionSlot } from "@/lib/product-catalog/partner-variant-commission-read";
import type { ProductBillingInterval } from "@/lib/product-catalog/variants";
import type { CommissionTermsGenerationFacts } from "./commission-terms-generate";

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
};

/** Human-readable Core qualification — shared program rules, not tenant hardcodes. */
export function coreMonthlyQualificationRuleText(): string {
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
    return "Commission becomes eligible after the second successful ordinary monthly subscription payment. The first confirmed monthly payment registers pending qualification only.";
  }
  return `Monthly qualification follows Core commission rules (${first.action}/${second.action}).`;
}

export function coreAnnualQualificationRuleText(): string {
  const annual = qualifyFixedCommission({
    interval: "year",
    event: "first_confirmed_payment",
    paymentCaptured: true,
  });
  if (annual.action === "accrue" && annual.reason === "annual_on_first_paid_year") {
    return "Commission becomes eligible after the first successful annual subscription payment.";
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

export function formatMerchantRateSummary(row: MerchantCommissionFactRow): string | null {
  const name = row.productName.trim();
  if (!name) return null;
  if (row.publicationStatus !== "published") return null;
  if (row.mode === "percent" && row.percentRate != null && Number.isFinite(row.percentRate)) {
    return `${name}: ${row.percentRate}% of configured net basis (${row.earningTrigger})`;
  }
  if (row.mode === "fixed" && row.fixedAmountMajor != null && Number.isFinite(row.fixedAmountMajor)) {
    return `${name}: ${row.fixedAmountMajor.toFixed(2)} ${row.currency} fixed (${row.earningTrigger})`;
  }
  return null;
}

export function formatVariantSlotSummary(slot: PartnerVariantCommissionSlot): string | null {
  if (slot.status === "not_configured" || slot.status === "free_variant") return null;
  const interval = slot.billingInterval;
  const terms = decodeCommissionAdminTermsNotes(slot.notes, interval as ProductBillingInterval);
  const trigger =
    terms.qualification === "second_confirmed_paid_period"
      ? "second_confirmed_paid_period"
      : "first_confirmed_payment";
  const label = `${slot.productKey}/${slot.variantKey}/${interval}`;
  if (slot.status === "percent" && slot.ratePct != null) {
    return `${label}: ${slot.ratePct}% (${trigger})`;
  }
  if (
    (slot.status === "fixed" || slot.status === "explicit_zero") &&
    slot.amountMajor != null
  ) {
    return `${label}: ${slot.amountMajor.toFixed(2)} ${slot.currency || "NOK"} fixed (${trigger})`;
  }
  return null;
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
}): CommissionTermsGenerationFacts {
  const fromMerchant = (input.merchantRows ?? [])
    .map(formatMerchantRateSummary)
    .filter((row): row is string => Boolean(row));
  const fromSlots = (input.variantSlots ?? [])
    .map(formatVariantSlotSummary)
    .filter((row): row is string => Boolean(row));
  const variantRateSummaries = [...fromMerchant, ...fromSlots];

  return {
    sourceLocale: input.sourceLocale,
    companyDisplayName: input.companyDisplayName,
    payingEntityName: input.payingEntityName ?? null,
    monthlyQualificationRule: coreMonthlyQualificationRuleText(),
    annualQualificationRule: coreAnnualQualificationRuleText(),
    variantRateSummaries,
    payoutPolicySummary:
      input.payoutPolicySummary ??
      "Payouts follow the company's configured settlement settings in Aipify Core (manual payout unless otherwise configured).",
    refundPolicySummary:
      input.refundPolicySummary ??
      "Refunds, chargebacks, and cancellations reclassify related commission per Core settlement rules; history is retained.",
    freeTrialQualifies: coreFreeTrialQualifies(),
    oneTimeCommissionOnly: coreOneTimeCommissionOnlyFromRules(),
  };
}
