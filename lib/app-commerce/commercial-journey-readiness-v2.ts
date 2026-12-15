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

  const exactYesTokensRemaining = [
    "YES_PRODUCTION_PLATFORM_INVOICE_ECONOMIC_CLASSIFICATIONS_RLS_P0_V1_20261208",
    "YES_PRODUCTION_LIVE_STRIPE_PRICES",
    "YES_PRODUCTION_CHECKOUT_FLAGS",
    "YES_AUTHORIZED_CUSTOMER_ORG",
    "YES_FIRST_ORDINARY_APP_PURCHASE",
    "YES_DESIGN_PACK_CHECKOUT_LIVE",
  ];

  const ownerActions: string[] = [];
  if (!stripe.stripeSecretPresent) {
    ownerActions.push(stripe.ownerActionIfBlocked);
  } else {
    ownerActions.push(
      "Re-run LIVE RO reconcile with restricted key present; return redacted discrepancy matrix before YES_PRODUCTION_LIVE_STRIPE_PRICES.",
    );
  }
  ownerActions.push(
    "Review sealed Finance RLS P0 YES pack (full SHA256) before apply.",
    "After Stripe RO proofs: YES_PRODUCTION_LIVE_STRIPE_PRICES with exact verified variants only.",
    "YES_PRODUCTION_CHECKOUT_FLAGS sets AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED=1 on both Production projects (never TEST flags).",
    "YES_AUTHORIZED_CUSTOMER_ORG + YES_FIRST_ORDINARY_APP_PURCHASE for named tenant/product/amount — owner may perform purchase; agent records redacted proof.",
    "YES_DESIGN_PACK_CHECKOUT_LIVE remains a separate one-time gate.",
  );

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
      stripe_live_ro_reconcile: stripe.stripeSecretPresent ? "blocked_runtime_proof" : "blocked_secret",
      stripe_price_bind: "blocked_owner_yes",
      checkout_flags: checkout.checkoutEnabled ? "ready_code" : "fail_closed",
      finance_rls_p0: "blocked_owner_yes",
      first_ordinary_purchase: "blocked_owner_yes",
      design_pack_live: "blocked_owner_yes",
      entitlement_delivery: "fail_closed",
      license_access_proof: "blocked_runtime_proof",
    },
    ownerActions,
  };
}
