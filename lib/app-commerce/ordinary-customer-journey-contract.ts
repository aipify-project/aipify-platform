/**
 * Ordinary customer commercial journey — code contract (no bypass).
 * Demo registration + first paid purchase remain separately owner-authorized.
 */

export const ORDINARY_CUSTOMER_JOURNEY_STEPS_V3 = [
  {
    id: "register",
    surface: "APP establish-workspace / complete_aipify_workspace_registration",
    requires: "Agent 2 passwordless readiness for owned identities",
    bypassForbidden: true,
  },
  {
    id: "free_onboarding",
    surface: "Buddy/Kompis Web free plan + product onboarding",
    requires: "Ordinary org + owner membership",
    bypassForbidden: true,
  },
  {
    id: "paid_checkout",
    surface: "UnifiedCheckout / createAppCommerceCheckout",
    requires:
      "YES_AUTHORIZED_CUSTOMER_ORG + YES_PRODUCTION_CHECKOUT_FLAGS + purchasable offer",
    bypassForbidden: true,
  },
  {
    id: "entitlement_delivery",
    surface: "Stripe webhook → Core entitlement projection",
    requires: "Canonical LIVE webhook destination + paid session",
    bypassForbidden: true,
  },
  {
    id: "product_activation",
    surface: "APP product open / module gate",
    requires: "Delivered entitlement for product family",
    bypassForbidden: true,
  },
  {
    id: "invoices_receipts",
    surface: "Finance / customer billing surfaces",
    requires: "Stripe invoice + Finance register RPCs",
    bypassForbidden: true,
  },
  {
    id: "upgrade_downgrade",
    surface: "Product store plan change + Stripe subscription update",
    requires: "Active paid subscription + capacity rules",
    bypassForbidden: true,
  },
  {
    id: "cancel",
    surface: "Customer cancel / License Center recovery",
    requires: "Active subscription; no silent data delete",
    bypassForbidden: true,
  },
  {
    id: "independent_subscriptions",
    surface: "Product-scoped subscription gate",
    requires: "activeBillableProductKeys — cross-product purchase allowed",
    bypassForbidden: true,
  },
] as const;

export const ORDINARY_CUSTOMER_JOURNEY_HARD_RULES_V3 = [
  "No fabricated internal lifetime on Demo / ordinary customers",
  "No privileged checkout bypass",
  "Preserve 51 LIVE Stripe bindings",
  "Booking/Rental purchasable=false until Agent 5 + YES",
  "Design Pack blocked until YES_DESIGN_PACK_CHECKOUT_LIVE",
  "Aipify CSP sellers never require purchased Sales Partner SKU",
] as const;
