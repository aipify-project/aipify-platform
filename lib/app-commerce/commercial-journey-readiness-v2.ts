/**
 * Purchase → license → access readiness matrix (Agent 1 E2E V2).
 * Honest gates only — never claim LIVE operational without authorized proof.
 */

import { getStripeLiveReconcileStatusV2 } from "./stripe-live-reconcile-status-v2";
import { resolveAppCommerceCheckoutGate } from "./checkout-policy";
import { summarizeStripeLiveOwnerManifestV1 } from "./stripe-live-owner-price-manifest-v1";

export type CommercialJourneyGateStatus =
  | "ready_code"
  | "blocked_secret"
  | "blocked_owner_yes"
  | "blocked_runtime_proof"
  | "fail_closed";

export type CommercialJourneyReadinessV2 = {
  codePresentationComplete: boolean;
  stripeManifestRowCount: number;
  stripeExplicitPriceIds: number;
  stripeMissingKeys: string[];
  stripeLiveVerified: false;
  stripeSecretPresent: boolean;
  checkoutGateEnabled: boolean;
  checkoutProductionClosedUnlessYes: true;
  entitlementDeliveryCodePresent: true;
  licenseAccessVerified: false;
  runtimeEvidence: false;
  ownerVisualQa: "not_run";
  overallComplete: false;
  activationOrder: readonly [
    "payment",
    "entitlement",
    "schema_rpc",
    "permissions",
    "validation",
    "smoke",
    "menu",
  ];
  exactYesTokensRemaining: string[];
  gates: Record<string, CommercialJourneyGateStatus>;
  ownerActions: string[];
};

export function getCommercialJourneyReadinessV2(env: NodeJS.ProcessEnv = process.env): CommercialJourneyReadinessV2 {
  const stripe = getStripeLiveReconcileStatusV2({
    secretPresent: Boolean(env.STRIPE_SECRET_KEY?.trim()),
  });
  const summary = summarizeStripeLiveOwnerManifestV1();
  const checkout = resolveAppCommerceCheckoutGate(env);

  // LIVE Stripe catalog bind 51/51 accepted 2026-12-15 — do not re-approve.
  // Finance RLS P0 applied Production 2026-12-15 under exact YES — do not re-request.
  const exactYesTokensRemaining = [
    "YES_PRODUCTION_AIPIFY_DEMO_ORDINARY_CUSTOMER_ORG_V1",
    "YES_AUTHORIZED_CUSTOMER_ORG",
    "YES_PRODUCTION_CHECKOUT_FLAGS",
    "YES_FIRST_ORDINARY_APP_PURCHASE",
    "YES_DESIGN_PACK_CHECKOUT_LIVE",
    "YES_BOOKING_RENTAL_PURCHASE_CHECKOUT_OPEN_AIPIFY_GROUP_AS",
    "YES_PRODUCTION_SPACE_PACK_LIVE_BIND",
    "YES_RETIRE_AUTHENTICATED_PARTNERS_SHELL",
  ];

  const ownerActions: string[] = [
    "Await Agent 2 passwordless proof, then YES_PRODUCTION_AIPIFY_DEMO_ORDINARY_CUSTOMER_ORG_V1 (validated legal orgnr + demo@aipify.ai).",
    "YES_AUTHORIZED_CUSTOMER_ORG with exact Demo UUID before checkout flags — both Production projects.",
    "YES_PRODUCTION_CHECKOUT_FLAGS — AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED=1 on both Production aliases (never TEST flags).",
    "YES_FIRST_ORDINARY_APP_PURCHASE for named tenant/product/amount — owner may perform purchase; agent records redacted entitlement+menu proof.",
    "YES_DESIGN_PACK_CHECKOUT_LIVE remains a separate one-time gate (Agent 4).",
    "Booking/Rental stay purchasable=false until Agent 5 readiness + YES_BOOKING_RENTAL_PURCHASE_CHECKOUT_OPEN_AIPIFY_GROUP_AS (overlap SQL already applied).",
    "FAQ/Product Space Pack addons absent from sealed 51 — provide LIVE price IDs then YES_PRODUCTION_SPACE_PACK_LIVE_BIND (do not invent IDs; do not re-bind 51).",
    "YES_RETIRE_AUTHENTICATED_PARTNERS_SHELL only after owner visual QA of native Selgerpanel + soft-redirect.",
    "Consolidated pack: docs/platform/AIPIFY_AGENT_1_COMMERCIAL_ACTIVATION_STAGES_CONDITIONAL_YES_PACK_V5.text",
  ];
  if (!stripe.stripeSecretPresent) {
    ownerActions.push(stripe.ownerActionIfBlocked);
  }

  return {
    codePresentationComplete: true,
    stripeManifestRowCount: summary.rowCount,
    stripeExplicitPriceIds: summary.explicitPriceIds,
    stripeMissingKeys: summary.missingKeys,
    stripeLiveVerified: false,
    stripeSecretPresent: stripe.stripeSecretPresent,
    checkoutGateEnabled: checkout.checkoutEnabled,
    checkoutProductionClosedUnlessYes: true,
    entitlementDeliveryCodePresent: true,
    licenseAccessVerified: false,
    runtimeEvidence: false,
    ownerVisualQa: "not_run",
    overallComplete: false,
    activationOrder: [
      "payment",
      "entitlement",
      "schema_rpc",
      "permissions",
      "validation",
      "smoke",
      "menu",
    ],
    exactYesTokensRemaining,
    gates: {
      product_cards_shared: "ready_code",
      seller_card_list_toggle: "ready_code",
      stripe_live_ro_reconcile: stripe.stripeSecretPresent ? "ready_code" : "blocked_secret",
      stripe_price_bind: "ready_code",
      checkout_flags: checkout.checkoutEnabled ? "ready_code" : "fail_closed",
      finance_rls_p0: "ready_code",
      authorized_customer_org: "blocked_owner_yes",
      demo_ordinary_org: "blocked_owner_yes",
      first_ordinary_purchase: "blocked_owner_yes",
      design_pack_live: "blocked_owner_yes",
      booking_rental_purchase: "fail_closed",
      entitlement_delivery: "fail_closed",
      license_access_proof: "blocked_runtime_proof",
    },
    ownerActions,
  };
}
