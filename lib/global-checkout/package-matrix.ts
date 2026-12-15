/**
 * Expected commercial packages for public checkout (Agent 1 authority).
 * Display references from marketing are NOT payment truth.
 * Checkout must resolve purchasable offers from Core / published catalog + Stripe mapping.
 */

import { WEBSITE_KOMPIS_PLAN_CATALOG } from "@/lib/website-kompis-plans/catalog";
import { SALES_PARTNER_LEVEL_CAPACITY } from "@/lib/app-commerce/subscription-lifecycle";
import { SALES_PARTNER_STARTER_LIVE_BINDING } from "@/lib/app-commerce/stripe-retrieve";
import { STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1 } from "@/lib/app-commerce/stripe-live-owner-price-manifest-v1";

export type GlobalCheckoutProductFamily = "kompis_web" | "sales_partner_commercial";

export type GlobalCheckoutBillingInterval = "month" | "year";

export type PackageDisplayReference = {
  productFamily: GlobalCheckoutProductFamily;
  planKey: string;
  /** Marketing / owner-observed display only — not Stripe truth. */
  displayReference: {
    answerQuota?: number;
    maxActiveSellers?: number;
    monthlyNokMajor?: number | null;
    yearlyNokMajor?: number | null;
    currency: "NOK";
    vatStatus: "unknown" | "exclusive" | "inclusive";
  };
  /** Capacity that entitlement writers must apply after verified payment. */
  capacity: {
    kind: "answer_quota" | "active_sellers";
    value: number;
    renews: "lifetime_total" | "monthly" | "none";
  };
  requiresCard: boolean;
  /** Public CTA may start Stripe only when Core offer is published + purchasable + gate open. */
  checkoutChannel: "stripe_direct" | "free_registration" | "closed";
  /** Known LIVE Stripe binding if any (never invent). */
  knownLiveStripeOfferId: string | null;
};

function kompisDisplay(planId: "free" | "standard" | "pro"): PackageDisplayReference {
  const plan = WEBSITE_KOMPIS_PLAN_CATALOG.find((p) => p.id === planId)!;
  return {
    productFamily: "kompis_web",
    planKey: planId,
    displayReference: {
      answerQuota: plan.answerQuota,
      monthlyNokMajor: plan.monthlyPrice ? plan.monthlyPrice.amountMinor / 100 : null,
      yearlyNokMajor: plan.annualPrice ? plan.annualPrice.amountMinor / 100 : null,
      currency: "NOK",
      vatStatus: "unknown",
    },
    capacity: {
      kind: "answer_quota",
      value: plan.answerQuota,
      renews: plan.quotaKind === "lifetime_total" ? "lifetime_total" : "monthly",
    },
    requiresCard: plan.requiresCard,
    checkoutChannel: planId === "free" ? "free_registration" : "closed",
    knownLiveStripeOfferId: null,
  };
}

function salesPartnerYearlyMajor(
  level: "starter" | "business" | "professional" | "enterprise",
): number | null {
  const row = STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1.find(
    (r) => r.manifestKey === `sales_partner_${level}_year`,
  );
  return row ? row.unitAmountMinor / 100 : null;
}

function salesPartnerDisplay(
  level: "starter" | "business" | "professional" | "enterprise"
): PackageDisplayReference {
  const cap = SALES_PARTNER_LEVEL_CAPACITY[level];
  return {
    productFamily: "sales_partner_commercial",
    planKey: level,
    displayReference: {
      maxActiveSellers: cap.maxActiveSellers ?? undefined,
      monthlyNokMajor: cap.monthlyNokExVat,
      yearlyNokMajor: salesPartnerYearlyMajor(level),
      currency: "NOK",
      vatStatus: "exclusive",
    },
    capacity: {
      kind: "active_sellers",
      value: cap.maxActiveSellers ?? 0,
      renews: "monthly",
    },
    requiresCard: true,
    checkoutChannel: "closed",
    knownLiveStripeOfferId:
      level === "starter" ? SALES_PARTNER_STARTER_LIVE_BINDING.offerId : null,
  };
}

/** Full matrix Agent 3 may present — purchase remains fail-closed until Core + gate. */
export const GLOBAL_CHECKOUT_PACKAGE_MATRIX: readonly PackageDisplayReference[] = [
  kompisDisplay("free"),
  kompisDisplay("standard"),
  kompisDisplay("pro"),
  salesPartnerDisplay("starter"),
  salesPartnerDisplay("business"),
  salesPartnerDisplay("professional"),
  salesPartnerDisplay("enterprise"),
] as const;

export function getPackageDisplayReference(
  productFamily: GlobalCheckoutProductFamily,
  planKey: string
): PackageDisplayReference | null {
  return (
    GLOBAL_CHECKOUT_PACKAGE_MATRIX.find(
      (row) => row.productFamily === productFamily && row.planKey === planKey
    ) ?? null
  );
}

/**
 * Observed marketing display vs Sales Partner Core-approved capacity prices.
 * Kompis Web: catalog display 599/1199 — Stripe LIVE mapping NOT bound in Core for public buy.
 * Sales Partner Starter: LIVE offerId known; other levels display-only until published purchasable.
 */
export const PACKAGE_PRICE_AUTHORITY_NOTES = {
  kompis_web: {
    displaySource: "lib/website-kompis-plans/catalog.ts (planned, checkoutEnabled=false)",
    coreAuthority: "get_csp_product_variants_bundle / published commerce catalog",
    stripeLiveBound: false,
    deviation:
      "Public UI may show NOK 599 / 5 990 and 1 199 / 11 990 — these are display references only until Core publishes purchasable Stripe price IDs.",
  },
  sales_partner_commercial: {
    displaySource: "lib/app-commerce/subscription-lifecycle.ts SALES_PARTNER_LEVEL_CAPACITY",
    coreAuthority: "published commerce catalog + organization commercial license",
    stripeLiveBoundOfferId: SALES_PARTNER_STARTER_LIVE_BINDING.offerId,
    stripeLivePriceIdPresent: true,
    note:
      "Only Starter month NOK has an authorized LIVE Stripe binding for APP commerce. Public channel remains gated closed until AIPIFY_PUBLIC_CHECKOUT_ENABLED=1 + commerce YES.",
  },
} as const;

/** Free registration preserves product/plan without payment. */
export function buildFreeRegistrationHref(input: {
  productFamily: GlobalCheckoutProductFamily;
  planKey: string;
  locale?: string;
}): string {
  const params = new URLSearchParams({
    product: input.productFamily,
    plan: input.planKey,
    checkout: "free",
  });
  if (input.locale) params.set("locale", input.locale);
  return `/start?${params.toString()}`;
}

/** Cancel return preserves selection for Agent 3 sales pages. */
export function buildCancelReturnHref(input: {
  productFamily: GlobalCheckoutProductFamily;
  planKey: string;
  interval: GlobalCheckoutBillingInterval;
  basePath: string;
}): string {
  const params = new URLSearchParams({
    product: input.productFamily,
    plan: input.planKey,
    interval: input.interval,
    checkout: "cancelled",
  });
  const base = input.basePath.startsWith("/") ? input.basePath : `/${input.basePath}`;
  return `${base}?${params.toString()}`;
}
