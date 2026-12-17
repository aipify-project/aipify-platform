/**
 * Map merchant product-commission register drafts ↔ shared modal variant shape.
 * Does not invent a second engine — persists through product-commissions Core writer.
 */

import {
  decodeCommissionAdminTermsNotes,
  encodeCommissionAdminTermsNotes,
  type CommissionAdminTerms,
} from "@/lib/product-catalog/commission-admin-terms";
import {
  VARIANT_COMMISSION_PERCENT_BASIS,
  type VariantIntervalCommissionRule,
} from "@/lib/product-catalog/variant-commission";
import type { ProductVariantDefinition } from "@/lib/product-catalog/variants";
import type {
  ProductCommissionRegisterDraft,
  ProductEarningTrigger,
} from "@/lib/sales-partner-commercial-product/product-commission-register";

export function merchantDraftToVariantDefinitions(
  productKey: string,
  draft: ProductCommissionRegisterDraft,
): ProductVariantDefinition[] {
  const currency = (draft.currency || "NOK").toUpperCase();
  const rule = draftToRule(draft);
  const interval = draft.isSubscriptionProduct ? "month" : "one_time";
  const price = {
    currency,
    amountMajor: draft.referencePriceMajor,
    amountMinor:
      draft.referencePriceMajor != null
        ? Math.round(draft.referencePriceMajor * 100)
        : null,
    interval: interval as "month" | "one_time",
    vatLabel: "exclusive" as const,
    providerPriceId: null,
    purchasable: false,
    commission: rule,
  };

  return [
    {
      variantKey: "default",
      productKey,
      adminName: draft.productName || productKey,
      customerLabel: draft.productName || productKey,
      sortOrder: 0,
      active: true,
      recommended: false,
      quotaValue: null,
      quotaUnit: null,
      quotaKind: "none",
      annualRenewsQuotaMonthly: false,
      monthlyPrice: draft.isSubscriptionProduct ? { ...price, interval: "month" } : null,
      yearlyPrice: null,
      oneTimePrice: draft.isSubscriptionProduct ? null : { ...price, interval: "one_time" },
      features: [],
    },
  ];
}

function draftToRule(draft: ProductCommissionRegisterDraft): VariantIntervalCommissionRule | null {
  const currency = (draft.currency || "NOK").toUpperCase();
  const configured =
    draft.mode === "fixed"
      ? draft.fixedAmountMajor != null
      : draft.percentRate != null;
  if (!configured) return null;

  const terms: CommissionAdminTerms = {
    frequency:
      draft.earningTrigger === "every_qualifying_payment" ? "recurring" : "one_time",
    qualification:
      draft.earningTrigger === "second_distinct_paid_period"
        ? "second_confirmed_paid_period"
        : "first_confirmed_payment",
    recurringDuration:
      draft.earningTrigger === "every_qualifying_payment" ? "ongoing" : null,
  };

  if (draft.mode === "percent") {
    return {
      active: true,
      model: "percent",
      amountMajor: null,
      ratePct: draft.percentRate,
      currency,
      percentBasis: VARIANT_COMMISSION_PERCENT_BASIS,
      adminNotes: encodeCommissionAdminTermsNotes(terms),
    };
  }
  return {
    active: true,
    model: "fixed",
    amountMajor: draft.fixedAmountMajor,
    ratePct: null,
    currency,
    percentBasis: VARIANT_COMMISSION_PERCENT_BASIS,
    adminNotes: encodeCommissionAdminTermsNotes(terms),
  };
}

export function variantDefinitionsToMerchantDraftPatch(
  variants: ProductVariantDefinition[],
  previous: ProductCommissionRegisterDraft,
): Partial<ProductCommissionRegisterDraft> {
  const variant = variants[0];
  if (!variant) return {};
  const price = variant.monthlyPrice ?? variant.oneTimePrice ?? variant.yearlyPrice;
  const rule = price?.commission ?? null;
  if (!rule) {
    return {
      fixedAmountMajor: null,
      percentRate: null,
    };
  }

  const interval = price?.interval ?? "one_time";
  const terms = decodeCommissionAdminTermsNotes(rule.adminNotes, interval);
  const earningTrigger: ProductEarningTrigger =
    terms.frequency === "recurring"
      ? "every_qualifying_payment"
      : terms.qualification === "second_confirmed_paid_period"
        ? "second_distinct_paid_period"
        : "first_confirmed_payment";

  return {
    ...previous,
    currency: rule.currency || previous.currency,
    referencePriceMajor: price?.amountMajor ?? previous.referencePriceMajor,
    mode: rule.model,
    fixedAmountMajor: rule.model === "fixed" ? rule.amountMajor : null,
    percentRate: rule.model === "percent" ? rule.ratePct : null,
    earningTrigger,
    isSubscriptionProduct: Boolean(variant.monthlyPrice || variant.yearlyPrice),
  };
}
