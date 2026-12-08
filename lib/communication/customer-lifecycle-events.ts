/**
 * Automated customer communication event catalog (Agent 3).
 * Extends product-communication standards. Transport OFF until verified Core event + YES.
 * Never generate payment confirmations before verified payment.
 * Never duplicate Stripe receipts.
 */

export const CUSTOMER_LIFECYCLE_EMAIL_EVENTS = [
  "account_registered",
  "welcome_onboarding",
  "product_purchased",
  "product_activation_success",
  "invoice_receipt_available",
  "purchased_product_not_configured",
  "trial_expiring",
  "trial_expired",
  "payment_failed",
  "payment_method_updated",
  "subscription_renewed",
  "annual_renewal_reminder",
  "subscription_cancelled",
  "subscription_terminated",
  "product_upgraded",
  "additional_capacity_purchased",
] as const;

export type CustomerLifecycleEmailEvent = (typeof CUSTOMER_LIFECYCLE_EMAIL_EVENTS)[number];

export type CustomerLifecycleEventDefinition = {
  event: CustomerLifecycleEmailEvent;
  /** Requires confirmed Core/Finance status before enqueue. */
  requiresVerifiedPayment: boolean;
  /** Stripe owns receipt — Aipify must not duplicate. */
  stripeReceiptException: boolean;
  contractual: true;
  transportAllowed: false;
  /** Shared outbox / product-communication bridge key when mapped. */
  productTemplateBridge:
    | "welcome"
    | "product_activated"
    | "plan_upgraded"
    | "renewal_reminder"
    | "renewal_failed_extra_access"
    | "access_suspended"
    | "access_reactivated"
    | null;
};

export const CUSTOMER_LIFECYCLE_CATALOG: readonly CustomerLifecycleEventDefinition[] = [
  { event: "account_registered", requiresVerifiedPayment: false, stripeReceiptException: false, contractual: true, transportAllowed: false, productTemplateBridge: "welcome" },
  { event: "welcome_onboarding", requiresVerifiedPayment: false, stripeReceiptException: false, contractual: true, transportAllowed: false, productTemplateBridge: "welcome" },
  { event: "product_purchased", requiresVerifiedPayment: true, stripeReceiptException: true, contractual: true, transportAllowed: false, productTemplateBridge: null },
  { event: "product_activation_success", requiresVerifiedPayment: true, stripeReceiptException: false, contractual: true, transportAllowed: false, productTemplateBridge: "product_activated" },
  { event: "invoice_receipt_available", requiresVerifiedPayment: true, stripeReceiptException: true, contractual: true, transportAllowed: false, productTemplateBridge: null },
  { event: "purchased_product_not_configured", requiresVerifiedPayment: true, stripeReceiptException: false, contractual: true, transportAllowed: false, productTemplateBridge: null },
  { event: "trial_expiring", requiresVerifiedPayment: false, stripeReceiptException: false, contractual: true, transportAllowed: false, productTemplateBridge: "renewal_reminder" },
  { event: "trial_expired", requiresVerifiedPayment: false, stripeReceiptException: false, contractual: true, transportAllowed: false, productTemplateBridge: "access_suspended" },
  { event: "payment_failed", requiresVerifiedPayment: false, stripeReceiptException: false, contractual: true, transportAllowed: false, productTemplateBridge: "renewal_failed_extra_access" },
  { event: "payment_method_updated", requiresVerifiedPayment: false, stripeReceiptException: false, contractual: true, transportAllowed: false, productTemplateBridge: null },
  { event: "subscription_renewed", requiresVerifiedPayment: true, stripeReceiptException: true, contractual: true, transportAllowed: false, productTemplateBridge: null },
  { event: "annual_renewal_reminder", requiresVerifiedPayment: false, stripeReceiptException: false, contractual: true, transportAllowed: false, productTemplateBridge: "renewal_reminder" },
  { event: "subscription_cancelled", requiresVerifiedPayment: false, stripeReceiptException: false, contractual: true, transportAllowed: false, productTemplateBridge: null },
  { event: "subscription_terminated", requiresVerifiedPayment: false, stripeReceiptException: false, contractual: true, transportAllowed: false, productTemplateBridge: "access_suspended" },
  { event: "product_upgraded", requiresVerifiedPayment: true, stripeReceiptException: false, contractual: true, transportAllowed: false, productTemplateBridge: "plan_upgraded" },
  { event: "additional_capacity_purchased", requiresVerifiedPayment: true, stripeReceiptException: false, contractual: true, transportAllowed: false, productTemplateBridge: "plan_upgraded" },
] as const;

export function mayEnqueueCustomerLifecycleEmail(input: {
  event: CustomerLifecycleEmailEvent;
  paymentVerified: boolean;
}): { ok: true } | { ok: false; reason: string } {
  const def = CUSTOMER_LIFECYCLE_CATALOG.find((r) => r.event === input.event);
  if (!def) return { ok: false, reason: "unknown_event" };
  if (def.transportAllowed !== false) {
    return { ok: false, reason: "transport_unexpectedly_open" };
  }
  if (def.requiresVerifiedPayment && !input.paymentVerified) {
    return { ok: false, reason: "payment_not_verified" };
  }
  if (def.stripeReceiptException) {
    return { ok: false, reason: "stripe_owns_receipt_do_not_duplicate" };
  }
  return { ok: true };
}
