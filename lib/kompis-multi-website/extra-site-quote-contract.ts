/**
 * Extra website / domain licensing — Agent 1 quote + fulfillment contract for Agent 2 UI.
 * Ordinary Kompis Web includes one site. Each additional independent site = 50% of
 * equivalent ordinary monthly Core price. No client pricing trust. Purchase blocked until
 * published Stripe price binding + owner YES.
 */

import {
  KOMPIS_MULTI_WEBSITE_AGENT1_CONTRACT,
  KOMPIS_MULTI_WEBSITE_PRODUCT_KEY,
} from "./agent1-contract";

export type ExtraSiteQuoteRequest = {
  organizationId: string;
  /** Core catalog variant key — never client amount. */
  ordinaryVariantKey: string;
  currency: string;
  /** Requested extra site count (not including the base included site). */
  extraSiteQuantity: number;
  billingInterval: "month" | "year";
  eligibleTermConfirmed: boolean;
};

export type ExtraSiteQuoteResult =
  | {
      ok: true;
      productKey: typeof KOMPIS_MULTI_WEBSITE_PRODUCT_KEY;
      extraSiteQuantity: number;
      unitPriceMajor: number;
      currency: string;
      discountPercentOfOrdinary: 50;
      stripePriceId: string;
      quoteExpiresAtIso: string;
      purchaseEnabled: true;
    }
  | {
      ok: false;
      reason:
        | "purchase_path_blocked"
        | "quantity_invalid"
        | "currency_invalid"
        | "variant_unresolved"
        | "stripe_price_unmapped"
        | "term_not_eligible"
        | "lifetime_policy_unconfirmed"
        | "annual_policy_unconfirmed";
      purchaseEnabled: false;
    };

export const EXTRA_SITE_PURCHASE_STATUS = {
  productKey: KOMPIS_MULTI_WEBSITE_PRODUCT_KEY,
  includedSitesPerOrdinarySubscription:
    KOMPIS_MULTI_WEBSITE_AGENT1_CONTRACT.includedSitesPerOrdinarySubscription,
  extraSiteDiscountPercentOfOrdinary:
    KOMPIS_MULTI_WEBSITE_AGENT1_CONTRACT.extraSiteDiscountPercentOfOrdinary,
  /** Until Stripe price + YES_V23_EXTRA_SITE_CHECKOUT — honest unavailable. */
  purchaseEnabled: false as const,
  quoteRpcReady: false as const,
  fulfillmentAfterVerifiedPaymentOnly: true as const,
  pendingOrderExpandsEntitlement: false as const,
  agent2OwnsUi: true as const,
  agent1OwnsQuoteBillingEntitlement: true as const,
} as const;

/**
 * Pure quote gate — never returns a purchasable quote while purchaseEnabled is false.
 * Arithmetic helper for tests once a Core unit price is supplied by server resolution.
 */
export function computeExtraSiteUnitMajorFromOrdinaryMonthly(
  ordinaryMonthlyMajor: number,
): number | null {
  if (!Number.isFinite(ordinaryMonthlyMajor) || ordinaryMonthlyMajor <= 0) return null;
  // 50% of ordinary monthly; round to nearest minor-friendly major (2dp currencies).
  return Math.round(ordinaryMonthlyMajor * 0.5 * 100) / 100;
}

export function prepareExtraSiteQuote(
  request: ExtraSiteQuoteRequest,
  resolved?: {
    ordinaryMonthlyMajor: number;
    stripePriceId: string | null;
    quoteExpiresAtIso: string;
  },
): ExtraSiteQuoteResult {
  if (!EXTRA_SITE_PURCHASE_STATUS.purchaseEnabled) {
    return { ok: false, reason: "purchase_path_blocked", purchaseEnabled: false };
  }
  if (!Number.isInteger(request.extraSiteQuantity) || request.extraSiteQuantity < 1) {
    return { ok: false, reason: "quantity_invalid", purchaseEnabled: false };
  }
  if (!request.currency.trim()) {
    return { ok: false, reason: "currency_invalid", purchaseEnabled: false };
  }
  if (!request.eligibleTermConfirmed) {
    return { ok: false, reason: "term_not_eligible", purchaseEnabled: false };
  }
  if (request.billingInterval === "year") {
    return { ok: false, reason: "annual_policy_unconfirmed", purchaseEnabled: false };
  }
  if (!resolved?.ordinaryMonthlyMajor || !resolved.stripePriceId) {
    return { ok: false, reason: "stripe_price_unmapped", purchaseEnabled: false };
  }
  const unit = computeExtraSiteUnitMajorFromOrdinaryMonthly(resolved.ordinaryMonthlyMajor);
  if (unit == null) {
    return { ok: false, reason: "variant_unresolved", purchaseEnabled: false };
  }
  return {
    ok: true,
    productKey: KOMPIS_MULTI_WEBSITE_PRODUCT_KEY,
    extraSiteQuantity: request.extraSiteQuantity,
    unitPriceMajor: unit,
    currency: request.currency.trim().toUpperCase(),
    discountPercentOfOrdinary: 50,
    stripePriceId: resolved.stripePriceId,
    quoteExpiresAtIso: resolved.quoteExpiresAtIso,
    purchaseEnabled: true,
  };
}
