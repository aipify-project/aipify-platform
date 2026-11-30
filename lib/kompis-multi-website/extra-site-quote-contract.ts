/**
 * Extra website / domain licensing — Agent 1 quote + fulfillment contract for Agent 2 UI.
 * Ordinary Kompis Web includes one site. Each additional independent site = 50% of
 * equivalent ordinary monthly Core price. No client pricing trust. Purchase blocked until
 * published Stripe price binding + owner YES.
 */

import { variantsForProduct } from "@/lib/product-catalog";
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
  /** Checkout stays OFF until YES_V24_EXTRA_SITE_CHECKOUT (+ Stripe price bind). */
  purchaseEnabled: false as const,
  /** Catalog arithmetic preview is ready; live quote RPC / Stripe bind is not. */
  quotePreviewReady: true as const,
  quoteRpcReady: false as const,
  fulfillmentAfterVerifiedPaymentOnly: true as const,
  pendingOrderExpandsEntitlement: false as const,
  agent2OwnsUi: true as const,
  agent1OwnsQuoteBillingEntitlement: true as const,
  capacitySnapshotPath: "lib/domain-license/capacity-snapshot.ts" as const,
} as const;

export type ExtraSiteQuotePreview =
  | {
      ok: true;
      previewOnly: true;
      purchaseEnabled: false;
      ordinaryProductKey: "kompis_web";
      ordinaryVariantKey: string;
      ordinaryMonthlyMajor: number;
      currency: string;
      extraSiteUnitMajor: number;
      discountPercentOfOrdinary: 50;
      stripePriceId: null;
      coreCspPriceRowPresent: false;
      reasonCheckoutBlocked: "purchase_path_blocked" | "stripe_price_unmapped";
    }
  | {
      ok: false;
      previewOnly: true;
      purchaseEnabled: false;
      reason: "variant_unresolved" | "ordinary_price_missing";
    };

/**
 * Server-owned preview from published catalog ordinary monthly (standard).
 * Never enables checkout. Core csp_product_variant_prices had zero kompis_web rows
 * at V24 investigation — Stripe mapping remains required before purchase YES.
 */
export function resolveExtraSiteQuotePreviewFromCatalog(input?: {
  ordinaryVariantAdminName?: string;
}): ExtraSiteQuotePreview {
  const adminName = input?.ordinaryVariantAdminName ?? "standard";
  const variant = variantsForProduct("kompis_web").find((v) => v.adminName === adminName);
  if (!variant) {
    return { ok: false, previewOnly: true, purchaseEnabled: false, reason: "variant_unresolved" };
  }
  const monthly = variant.monthlyPrice?.amountMajor;
  const currency = variant.monthlyPrice?.currency?.toUpperCase() ?? "NOK";
  if (monthly == null || !Number.isFinite(monthly) || monthly <= 0) {
    return {
      ok: false,
      previewOnly: true,
      purchaseEnabled: false,
      reason: "ordinary_price_missing",
    };
  }
  const unit = computeExtraSiteUnitMajorFromOrdinaryMonthly(monthly);
  if (unit == null) {
    return {
      ok: false,
      previewOnly: true,
      purchaseEnabled: false,
      reason: "ordinary_price_missing",
    };
  }
  return {
    ok: true,
    previewOnly: true,
    purchaseEnabled: false,
    ordinaryProductKey: "kompis_web",
    ordinaryVariantKey: variant.variantKey ?? adminName,
    ordinaryMonthlyMajor: monthly,
    currency,
    extraSiteUnitMajor: unit,
    discountPercentOfOrdinary: 50,
    stripePriceId: null,
    coreCspPriceRowPresent: false,
    reasonCheckoutBlocked: "stripe_price_unmapped",
  };
}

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
