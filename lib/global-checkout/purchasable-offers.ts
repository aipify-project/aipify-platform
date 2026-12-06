/**
 * Expected purchasable offer identity for public checkout.
 * Amounts and Stripe price IDs come only from Core published catalog — never hardcoded here.
 */

import type { AppCommerceCatalog, PublishedCommercePrice, PublishedCommerceProduct } from "@/lib/app-commerce/types";
import { findPublishedOffer } from "@/lib/app-commerce/published-catalog";
import { SALES_PARTNER_STARTER_LIVE_BINDING } from "@/lib/app-commerce/stripe-retrieve";
import {
  getPackageDisplayReference,
  type GlobalCheckoutBillingInterval,
  type GlobalCheckoutProductFamily,
} from "./package-matrix";

export type ExpectedPurchasableOffer = {
  productFamily: GlobalCheckoutProductFamily;
  planKey: string;
  interval: GlobalCheckoutBillingInterval;
  /** Canonical offerId Core should publish when purchasable. */
  expectedOfferId: string;
  productKey: string;
  capacityValue: number;
  capacityKind: "answer_quota" | "active_sellers";
  /** Known LIVE Stripe binding if already authorized (Starter only today). */
  knownLiveStripePriceId: string | null;
};

const KOMPIS_PLANS = ["standard", "pro"] as const;
const SP_PLANS = ["starter", "business", "professional", "enterprise"] as const;
const INTERVALS = ["month", "year"] as const;

/** Catalog of expected offer identities — resolution still requires Core published rows. */
export function listExpectedPurchasableOffers(): ExpectedPurchasableOffer[] {
  const out: ExpectedPurchasableOffer[] = [];
  for (const plan of KOMPIS_PLANS) {
    const pkg = getPackageDisplayReference("kompis_web", plan)!;
    for (const interval of INTERVALS) {
      out.push({
        productFamily: "kompis_web",
        planKey: plan,
        interval,
        expectedOfferId: `kompis_web_${plan}_${interval}_nok`,
        productKey: "kompis_web",
        capacityValue: pkg.capacity.value,
        capacityKind: "answer_quota",
        knownLiveStripePriceId: null,
      });
    }
  }
  for (const plan of SP_PLANS) {
    const pkg = getPackageDisplayReference("sales_partner_commercial", plan)!;
    for (const interval of INTERVALS) {
      const expectedOfferId = `sales_partner_commercial_${plan}_${interval}_nok`;
      out.push({
        productFamily: "sales_partner_commercial",
        planKey: plan,
        interval,
        expectedOfferId,
        productKey: "sales_partner_commercial",
        capacityValue: pkg.capacity.value,
        capacityKind: "active_sellers",
        knownLiveStripePriceId:
          plan === "starter" && interval === "month"
            ? SALES_PARTNER_STARTER_LIVE_BINDING.stripePriceId
            : null,
      });
    }
  }
  return out;
}

export type PurchasableOfferResolveResult =
  | {
      ok: true;
      expected: ExpectedPurchasableOffer;
      product: PublishedCommerceProduct;
      price: PublishedCommercePrice;
      stripeBound: boolean;
    }
  | {
      ok: false;
      expected: ExpectedPurchasableOffer | null;
      reason:
        | "unknown_selection"
        | "offer_missing_in_catalog"
        | "not_published"
        | "not_purchasable"
        | "stripe_price_unbound"
        | "live_price_mismatch";
    };

export function resolvePurchasableOffer(input: {
  catalog: AppCommerceCatalog;
  productFamily: GlobalCheckoutProductFamily;
  planKey: string;
  interval: GlobalCheckoutBillingInterval;
  /** When false, skip LIVE price-id match (Staging/TEST may bind a different authorized price_). */
  enforceKnownLiveStripePriceId?: boolean;
}): PurchasableOfferResolveResult {
  const expected =
    listExpectedPurchasableOffers().find(
      (row) =>
        row.productFamily === input.productFamily &&
        row.planKey === input.planKey &&
        row.interval === input.interval
    ) ?? null;

  if (!expected) {
    return { ok: false, expected: null, reason: "unknown_selection" };
  }

  let matched = findPublishedOffer(input.catalog, expected.expectedOfferId);
  if (!matched) {
    // Tolerate Core using variant_key match under the product family.
    for (const product of input.catalog.products) {
      if (product.productKey !== expected.productKey) continue;
      for (const price of product.prices) {
        if (price.interval !== input.interval) continue;
        const variant = (price.variantKey ?? "").toLowerCase();
        const offer = price.offerId.toLowerCase();
        if (variant === input.planKey || offer.includes(input.planKey)) {
          matched = { product, price };
          break;
        }
      }
      if (matched) break;
    }
  }

  if (!matched) {
    return { ok: false, expected, reason: "offer_missing_in_catalog" };
  }
  if (matched.product.publicationStatus !== "published") {
    return { ok: false, expected, reason: "not_published" };
  }
  if (!matched.product.purchasable) {
    return { ok: false, expected, reason: "not_purchasable" };
  }
  if (!matched.price.stripePriceId?.startsWith("price_")) {
    return { ok: false, expected, reason: "stripe_price_unbound" };
  }
  if (
    input.enforceKnownLiveStripePriceId !== false &&
    expected.knownLiveStripePriceId &&
    matched.price.stripePriceId !== expected.knownLiveStripePriceId
  ) {
    return { ok: false, expected, reason: "live_price_mismatch" };
  }

  return {
    ok: true,
    expected,
    product: matched.product,
    price: matched.price,
    stripeBound: true,
  };
}

/** Readiness matrix for RESULT / Agent 3 — never claims purchasable without Core bind. */
export function buildPurchasableCatalogReadiness(catalog: AppCommerceCatalog): Array<{
  expectedOfferId: string;
  planKey: string;
  interval: GlobalCheckoutBillingInterval;
  productFamily: GlobalCheckoutProductFamily;
  capacityValue: number;
  ready: boolean;
  reason: string;
}> {
  return listExpectedPurchasableOffers().map((expected) => {
    const resolved = resolvePurchasableOffer({
      catalog,
      productFamily: expected.productFamily,
      planKey: expected.planKey,
      interval: expected.interval,
    });
    if (resolved.ok) {
      return {
        expectedOfferId: expected.expectedOfferId,
        planKey: expected.planKey,
        interval: expected.interval,
        productFamily: expected.productFamily,
        capacityValue: expected.capacityValue,
        ready: true,
        reason: "core_published_purchasable",
      };
    }
    return {
      expectedOfferId: expected.expectedOfferId,
      planKey: expected.planKey,
      interval: expected.interval,
      productFamily: expected.productFamily,
      capacityValue: expected.capacityValue,
      ready: false,
      reason: resolved.reason,
    };
  });
}
