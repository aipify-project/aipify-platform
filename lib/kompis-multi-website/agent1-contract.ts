/**
 * Agent 1 coordination — Kompis Web multi-website commerce (V8).
 * Feature owner: CUSTOMER APP presentation · Agent 1: quote, Stripe, site entitlement.
 *
 * Commercial model (owner-approved):
 * - New ordinary Kompis Web subscription includes one website.
 * - Each additional website costs 50% of the ordinary price for the same package/interval.
 * - Each extra site gets its own license and answer quota.
 * - No hardcoded price, currency, or Stripe binding in Agent 2 APP code.
 */

export const KOMPIS_MULTI_WEBSITE_PRODUCT_KEY = "kompis_web_extra_site" as const;

export const KOMPIS_MULTI_WEBSITE_AGENT1_CONTRACT = {
  productKey: KOMPIS_MULTI_WEBSITE_PRODUCT_KEY,
  includedSitesPerOrdinarySubscription: 1,
  extraSiteDiscountPercentOfOrdinary: 50,
  priceHardcoded: false,
  purchaseCtaAllowed: false,
  learnMoreHref: "/app/account/subscription?tab=capacity",
  requiredFromAgent1: [
    "Authoritative quote RPC for N extra sites (package, interval, currency, rounding, proration)",
    "Stripe price / line-item binding only after owner-approved amount",
    "Site entitlement issuance after signed payment (idempotent order → site/license)",
    "Preserve Lifetime and existing domain capacities without re-billing",
    "purchaseCtaAllowed remains false until live checkout YES",
  ],
  forbiddenFromAgent2: [
    "Hardcoded extra-site currency amounts",
    "Local payment engine or Stripe price create",
    "Checkout CTA while purchaseCtaAllowed=false",
    "Manual license activation without signed payment",
    "Downgrade or re-bill existing Lifetime / agreed capacities",
  ],
  appSurfaces: [
    "/app/account/subscription?tab=capacity",
    "/app/website-kompis",
    "/app/website-kompis/knowledge",
  ],
} as const;

export function canShowExtraWebsitePurchaseCta(opts: {
  agent1PurchaseAllowed: boolean;
  quoteReady: boolean;
}): boolean {
  // purchaseCtaAllowed is intentionally const-false until Agent 1 checkout YES.
  // Read through a boolean so typecheck does not treat the comparison as unreachable.
  const contractAllowsPurchase = Boolean(
    KOMPIS_MULTI_WEBSITE_AGENT1_CONTRACT.purchaseCtaAllowed,
  );
  return (
    contractAllowsPurchase &&
    opts.agent1PurchaseAllowed === true &&
    opts.quoteReady === true
  );
}
