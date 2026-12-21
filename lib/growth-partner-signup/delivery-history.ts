/**
 * Communication history + delivery status for public seller application mail.
 * Records outcomes honestly (accepted ≠ inbox proof). Supports retry/dedupe keys.
 */

export type SellerEmailDeliveryKind =
  | "application_received"
  | "admin_new_application"
  | "application_approved"
  | "application_rejected"
  | "welcome_seller"
  | "platform_notification";

export type SellerEmailDeliveryStatus =
  | "accepted"
  | "failed"
  | "not_configured"
  | "rate_limited"
  | "no_recipients"
  | "not_attempted"
  | "recorded"
  | "locale_unavailable";

export type SellerEmailDeliveryEvent = {
  kind: SellerEmailDeliveryKind;
  status: SellerEmailDeliveryStatus;
  idempotencyKey: string;
  recipientCount: number;
  providerId?: string;
  recordedAt: string;
  /** True when this event was a replay of the same idempotency key. */
  duplicateProtected: boolean;
};

const recentKeys = new Map<string, SellerEmailDeliveryEvent>();
const MAX_KEYS = 2000;

export function recordSellerEmailDeliveryEvent(input: {
  kind: SellerEmailDeliveryKind;
  status: SellerEmailDeliveryStatus;
  idempotencyKey: string;
  recipientCount?: number;
  providerId?: string;
}): SellerEmailDeliveryEvent {
  const key = input.idempotencyKey.trim();
  const existing = key ? recentKeys.get(key) : undefined;
  if (existing) {
    return { ...existing, duplicateProtected: true };
  }

  const event: SellerEmailDeliveryEvent = {
    kind: input.kind,
    status: input.status,
    idempotencyKey: key || `anon-${Date.now()}`,
    recipientCount: Math.max(0, input.recipientCount ?? 0),
    ...(input.providerId ? { providerId: input.providerId } : {}),
    recordedAt: new Date().toISOString(),
    duplicateProtected: false,
  };

  if (key) {
    recentKeys.set(key, event);
    if (recentKeys.size > MAX_KEYS) {
      const first = recentKeys.keys().next().value;
      if (first) recentKeys.delete(first);
    }
  }
  return event;
}

export function isSuccessfulAdminNotification(
  status: SellerEmailDeliveryStatus,
  recipientCount: number,
): boolean {
  return status === "accepted" && recipientCount > 0;
}
