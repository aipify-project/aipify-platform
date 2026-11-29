/**
 * Canonical SaaS commerce webhook destination for Aipify Production APP.
 * Distinct from legacy Payment Providers display URL (api.aipify.ai) until reconciled.
 * Owner-configured LIVE destination (2026-11-29): we_1UhE4dJYPkrdM68VwTYx8GIB
 */
export const AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_URL =
  "https://app.aipify.ai/api/webhooks/stripe" as const;

export const AIPIFY_LEGACY_PAYMENT_PROVIDERS_STRIPE_WEBHOOK_URL =
  "https://api.aipify.ai/webhooks/stripe" as const;

/** Owner-created LIVE destination — signing secret lives only in Vercel Production Sensitive. */
export const AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_DESTINATION_ID =
  "we_1UhE4dJYPkrdM68VwTYx8GIB" as const;

/** Stripe Dashboard API version on the LIVE destination (Snapshot payload). */
export const AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_API_VERSION =
  "2026-06-24.dahlia" as const;

export const AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_EVENTS = [
  "checkout.session.completed",
  "invoice.payment_succeeded",
  "invoice.paid",
  "customer.subscription.updated",
  "customer.subscription.deleted",
] as const;

export type SaasStripeDeliveryEvidenceState =
  | "native_delivery_unverified"
  | "operator_signed_processing_verified"
  | "configuration_present";

export type SaasStripeWebhookAlignment = {
  canonicalLiveUrl: typeof AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_URL;
  legacyProvidersUiUrl: typeof AIPIFY_LEGACY_PAYMENT_PROVIDERS_STRIPE_WEBHOOK_URL;
  destinationId: typeof AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_DESTINATION_ID;
  apiVersion: typeof AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_API_VERSION;
  events: typeof AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_EVENTS;
  dualDestinationAllowedWithoutYes: false;
  /** Distinct from operator-signed commerce-ops replay — native Stripe→destination not yet observed. */
  deliveryEvidence: {
    configuration: "present";
    operatorSignedProcessing: "verified_v20";
    nativeStripeToDestination: "pending";
    invoiceEventNativeDelivery: "pending";
    state: SaasStripeDeliveryEvidenceState;
  };
  note: string;
};

export function getSaasStripeWebhookAlignment(): SaasStripeWebhookAlignment {
  return {
    canonicalLiveUrl: AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_URL,
    legacyProvidersUiUrl: AIPIFY_LEGACY_PAYMENT_PROVIDERS_STRIPE_WEBHOOK_URL,
    destinationId: AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_DESTINATION_ID,
    apiVersion: AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_API_VERSION,
    events: AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_EVENTS,
    dualDestinationAllowedWithoutYes: false,
    deliveryEvidence: {
      configuration: "present",
      operatorSignedProcessing: "verified_v20",
      nativeStripeToDestination: "pending",
      invoiceEventNativeDelivery: "pending",
      state: "native_delivery_unverified",
    },
    note:
      "SaaS APP destination we_1UhE4d… is configured. Operator-signed processing verified (V20). Native Stripe→destination delivery still pending. Legacy api.aipify.ai / aipify.tech untouched — do not dual-register or delete without YES. Do not show All systems operational for commerce while native delivery and invoice reconcile remain open.",
  };
}

/**
 * Handler uses raw body + HMAC verification — compatible with Snapshot payloads.
 * Event type strings are stable across API versions for the configured five events.
 */
export function isSaasStripeApiVersionCompatible(apiVersion: string | null | undefined): boolean {
  const v = (apiVersion ?? "").trim();
  if (!v) return false;
  // Accept owner destination version and any 2024+ Stripe version string for Snapshot events.
  return v === AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_API_VERSION || /^20(2[4-9]|[3-9]\d)/.test(v);
}
