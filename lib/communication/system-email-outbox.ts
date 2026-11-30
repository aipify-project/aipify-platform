/**
 * Shared outbox lifecycle for system email.
 * Transport master may allow enqueue; provider send stays disarmed until bounded-test YES.
 * There is no durable suppressed queue — each call is evaluated live; opening transport
 * does not replay or release prior suppressed results.
 */

import {
  SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
  SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
  type SharedSystemEmailEventDraft,
} from "./shared-system-email-events";
import { gateSharedSystemEmailTransport } from "./activation/transport-allowlist";

export const SYSTEM_EMAIL_OUTBOX_STATES = [
  "queued",
  "retrying",
  "failed",
  "suppressed",
  "sent",
  "held",
] as const;

export type SystemEmailOutboxState = (typeof SYSTEM_EMAIL_OUTBOX_STATES)[number];

export const SYSTEM_EMAIL_RETRY_BACKOFF_SECONDS = [60, 300, 1800, 7200] as const;

export function nextSystemEmailRetryAt(
  attempt: number,
  nowMs: number = Date.now(),
): number | null {
  if (attempt < 0 || attempt >= SYSTEM_EMAIL_RETRY_BACKOFF_SECONDS.length) return null;
  return nowMs + SYSTEM_EMAIL_RETRY_BACKOFF_SECONDS[attempt]! * 1000;
}

export function enqueueSystemEmailOutbox(draft: SharedSystemEmailEventDraft): {
  state: SystemEmailOutboxState;
  deliveryAllowed: false;
  idempotencyKey: string;
  gateReason?: string;
  holdReason?: string;
} {
  const gate = gateSharedSystemEmailTransport({
    event: draft.event,
    recipientCount: 1,
  });
  if (!gate.ok || !SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED) {
    return {
      state: "suppressed",
      deliveryAllowed: false,
      idempotencyKey: draft.idempotencyKey,
      gateReason: gate.ok ? "transport_master_off" : gate.reason,
    };
  }

  // Transport open: accept into held/queued contract — never send without provider arm.
  if (!SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED) {
    return {
      state: "held",
      deliveryAllowed: false,
      idempotencyKey: draft.idempotencyKey,
      holdReason: "awaiting_bounded_test_recipient_yes",
    };
  }

  return {
    state: "queued",
    deliveryAllowed: false,
    idempotencyKey: draft.idempotencyKey,
    holdReason: "provider_armed_awaiting_executor",
  };
}
