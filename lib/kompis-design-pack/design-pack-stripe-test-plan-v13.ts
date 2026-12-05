/**
 * Design Pack Stripe test-mode seal — prepare only.
 * No Stripe writes, charges, or checkout activation from this module.
 * Feature owner: CUSTOMER APP commercial (Agent 1).
 */

import { DESIGN_PACK_OWNER_APPROVED_COMMERCIAL, DESIGN_PACK_PRODUCT_KEY } from "./product";
import { COMMERCIAL_RUNTIME_MASTER } from "@/lib/commercial-billing-sales/runtime";

/** Exact next YES tokens — no invented Stripe IDs. */
export const DESIGN_PACK_STRIPE_TEST_PLAN_V13 = {
  kind: "prepare_only" as const,
  productKey: DESIGN_PACK_PRODUCT_KEY,
  liveWrites: false as const,
  purchaseCtaAllowed: COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed,
  pricePolicy: {
    amountMinorExVat: DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.amountMinorNokExVat,
    currency: DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.currency,
    billingKind: DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.billingKind,
    vatExcluded: true,
    siteScope: DESIGN_PACK_OWNER_APPROVED_COMMERCIAL.siteScope,
    requiresActiveKompisWeb: true,
    includesAllPremiumThemes: true,
  },
  /** Bind must create/lookup Core-owned Stripe product+price — never hardcode price_ in UI. */
  stripeObjectScope: {
    mode: "test" as const,
    productName: "Aipify Design Pack",
    priceAmountMinor: 24900,
    currency: "nok",
    taxBehavior: "exclusive" as const,
    type: "one_time" as const,
    metadataKeysRequired: [
      "aipify_product_key",
      "organization_id",
      "installation_id",
      "site_scope",
    ] as const,
  },
  webhook: {
    destinationKnown: "https://app.aipify.ai/api/webhooks/stripe" as const,
    requireSigned: true,
    idempotencyRequired: true,
    eventsRequired: [
      "checkout.session.completed",
      "charge.refunded",
      "charge.dispute.created",
    ] as const,
  },
  entitlementLifecycle: {
    onPaid: "admin/site entitlement for exact installation_id",
    onRefundOrChargeback: "revoke site entitlement → standard theme fallback",
    receiptRequired: true,
    serviceRoleSimulationIsNotVerifiedPayment: true,
  },
  openYesTokens: [
    "YES_DESIGN_PACK_STRIPE_TEST_BIND",
    "YES_DESIGN_PACK_FINANCIAL_TEST",
    "YES_DESIGN_PACK_STRIPE_BIND",
    "YES_DESIGN_PACK_CHECKOUT_LIVE",
  ] as const,
  forbiddenWithoutYes: [
    "Create Stripe product/price",
    "Charge / PaymentIntent / Checkout Session",
    "Flip purchaseCtaAllowed",
    "Write live webhook destination",
  ] as const,
} as const;
