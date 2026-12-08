/**
 * Localized-ready delivery status codes for Support customer email.
 * Status is evidence-based — never invents provider success.
 */

export const SUPPORT_EMAIL_CUSTOMER_DELIVERY_STATUSES = [
  "not_attempted",
  "blocked_gate_off",
  "blocked_unconfigured",
  "held",
  "queued",
  "sent",
  "delivered",
  "failed",
  "inbox_only",
] as const;

export type SupportEmailCustomerDeliveryStatus =
  (typeof SUPPORT_EMAIL_CUSTOMER_DELIVERY_STATUSES)[number];

/** UI presentation keys — map via i18n; never show raw enums alone. */
export const SUPPORT_EMAIL_CUSTOMER_DELIVERY_LABEL_KEYS = {
  not_attempted: "supportEmailDelivery.notAttempted",
  blocked_gate_off: "supportEmailDelivery.blockedGateOff",
  blocked_unconfigured: "supportEmailDelivery.blockedUnconfigured",
  held: "supportEmailDelivery.held",
  queued: "supportEmailDelivery.queued",
  sent: "supportEmailDelivery.sent",
  delivered: "supportEmailDelivery.delivered",
  failed: "supportEmailDelivery.failed",
  inbox_only: "supportEmailDelivery.inboxOnly",
} as const;

export function isSuccessfulSupportEmailDelivery(
  status: string | null | undefined,
): boolean {
  return status === "sent" || status === "queued" || status === "delivered";
}

export function normalizeSupportEmailCustomerDeliveryStatus(
  value: string | null | undefined,
): SupportEmailCustomerDeliveryStatus {
  if (
    value &&
    (SUPPORT_EMAIL_CUSTOMER_DELIVERY_STATUSES as readonly string[]).includes(value)
  ) {
    return value as SupportEmailCustomerDeliveryStatus;
  }
  return "not_attempted";
}
