/**
 * Stripe Embedded Checkout — prepared contract only.
 * Do not switch Production off hosted Checkout until first ordinary purchase
 * is verified and owner YES for embedded LIVE activation is signed.
 */

export const EMBEDDED_CHECKOUT_ACTIVATION = {
  status: "CODE_PREPARED_NOT_LIVE",
  requiresOwnerYes: "YES_PRODUCTION_EMBEDDED_CHECKOUT",
  rollback: "hosted_checkout_window_assign",
  sdk: "@stripe/react-stripe-js + stripe.checkout.sessions.create({ ui_mode: 'embedded' })",
  requiredRestrictedKeyPermissions: [
    "rak_price_read",
    "rak_product_read",
    "rak_checkout_session_write",
  ],
  preserves: [
    "core_offer_quote_validation",
    "organization_allowlist",
    "live_price_product_retrieve",
    "signed_webhook_license_activation",
  ],
  forbiddenUntilYes: [
    "production_ui_mode_embedded",
    "client_secret_logging",
    "new_window_checkout",
  ],
} as const;

export function isEmbeddedCheckoutLiveEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  return (
    env.AIPIFY_APP_COMMERCE_EMBEDDED_CHECKOUT_ENABLED === "1" &&
    env.AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED === "1"
  );
}
