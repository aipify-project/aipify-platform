/**
 * Canonical SaaS commerce webhook destination for Aipify Production APP.
 * Distinct from legacy Payment Providers display URL (api.aipify.ai) until reconciled.
 */
export const AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_URL =
  "https://app.aipify.ai/api/webhooks/stripe" as const;

export const AIPIFY_LEGACY_PAYMENT_PROVIDERS_STRIPE_WEBHOOK_URL =
  "https://api.aipify.ai/webhooks/stripe" as const;

export type SaasStripeWebhookAlignment = {
  canonicalLiveUrl: typeof AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_URL;
  legacyProvidersUiUrl: typeof AIPIFY_LEGACY_PAYMENT_PROVIDERS_STRIPE_WEBHOOK_URL;
  dualDestinationAllowedWithoutYes: false;
  note: string;
};

export function getSaasStripeWebhookAlignment(): SaasStripeWebhookAlignment {
  return {
    canonicalLiveUrl: AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_URL,
    legacyProvidersUiUrl: AIPIFY_LEGACY_PAYMENT_PROVIDERS_STRIPE_WEBHOOK_URL,
    dualDestinationAllowedWithoutYes: false,
    note:
      "SaaS APP fulfillment uses app.aipify.ai. Payment Providers UI may still show api.aipify.ai until Core provider center is reconciled — do not dual-register without YES.",
  };
}
