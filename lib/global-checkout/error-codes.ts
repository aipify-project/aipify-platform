/**
 * Stable error / status codes for public checkout + activation.
 * Agent 3 maps these to i18n keys — never invent parallel codes.
 */

export const PUBLIC_CHECKOUT_ERROR_CODES = [
  "checkout_closed",
  "offer_required",
  "offer_not_found",
  "offer_not_purchasable",
  "product_not_published",
  "interval_invalid",
  "currency_invalid",
  "free_plan_no_payment",
  "rate_limited",
  "rate_limit_unavailable",
  "idempotency_key_required",
  "idempotency_key_conflict",
  "client_price_rejected",
  "client_price_id_rejected",
  "client_tenant_rejected",
  "client_amount_rejected",
  "return_url_rejected",
  "active_entitlement_exists",
  "stripe_error",
  "stripe_live_required",
  "stripe_permission_denied",
  "activation_token_invalid",
  "activation_token_expired",
  "activation_email_unverified",
  "activation_conflict",
  "payment_not_verified",
  "unauthorized",
] as const;

export type PublicCheckoutErrorCode = (typeof PUBLIC_CHECKOUT_ERROR_CODES)[number];

/** i18n key path under marketing.publicCheckout.errors.* */
export function publicCheckoutErrorI18nKey(code: PublicCheckoutErrorCode): string {
  return `publicCheckout.errors.${code}`;
}

export const PUBLIC_CHECKOUT_STATUS_CODES = [
  "checkout_closed",
  "redirect_free_registration",
  "session_prepared",
  "payment_received",
  "activation_pending",
  "activation_incomplete_profile",
  "activation_complete",
  "payment_failed",
  "checkout_cancelled",
  "recovery_required",
] as const;

export type PublicCheckoutStatusCode = (typeof PUBLIC_CHECKOUT_STATUS_CODES)[number];

export function publicCheckoutStatusI18nKey(code: PublicCheckoutStatusCode): string {
  return `publicCheckout.status.${code}`;
}
