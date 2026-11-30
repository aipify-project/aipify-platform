/**
 * Shared system email transport allowlist (V22).
 * Transport master flag stays OFF until exact owner YES.
 * Even when open, only allowlisted events may enqueue for send.
 */

import {
  SHARED_SYSTEM_EMAIL_EVENTS,
  SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
  type SharedSystemEmailEvent,
} from "@/lib/communication/shared-system-email-events";

/**
 * Strict allowlist for first activation wave.
 * Events not listed are blocked even if transport master opens.
 */
export const SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWLIST = [
  "support_public_reply",
  "support_customer_reply",
  "support_new_request",
  "feedback_admin_reply",
  "seller_message_received",
  "seller_announcement_published",
] as const satisfies readonly SharedSystemEmailEvent[];

export type SharedSystemEmailAllowlistedEvent =
  (typeof SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWLIST)[number];

export type TransportGateResult =
  | { ok: true; event: SharedSystemEmailAllowlistedEvent }
  | {
      ok: false;
      reason:
        | "transport_master_off"
        | "event_not_allowlisted"
        | "unknown_event"
        | "bulk_forbidden";
    };

export function isSharedSystemEmailAllowlisted(
  event: string,
): event is SharedSystemEmailAllowlistedEvent {
  return (SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWLIST as readonly string[]).includes(event);
}

export function assertEventInSharedCatalog(event: string): event is SharedSystemEmailEvent {
  return (SHARED_SYSTEM_EMAIL_EVENTS as readonly string[]).includes(event);
}

/**
 * Gate a single outbound system email attempt.
 * Never allows bulk fan-out from this helper.
 */
export function gateSharedSystemEmailTransport(input: {
  event: string;
  /** Must be exactly 1 for bounded activation sends. */
  recipientCount: number;
}): TransportGateResult {
  if (!SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED) {
    return { ok: false, reason: "transport_master_off" };
  }
  if (input.recipientCount !== 1) {
    return { ok: false, reason: "bulk_forbidden" };
  }
  if (!assertEventInSharedCatalog(input.event)) {
    return { ok: false, reason: "unknown_event" };
  }
  if (!isSharedSystemEmailAllowlisted(input.event)) {
    return { ok: false, reason: "event_not_allowlisted" };
  }
  return { ok: true, event: input.event };
}
