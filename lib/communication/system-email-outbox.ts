/**
 * Shared outbox lifecycle for system email. Transport stays closed.
 * Agent 3 owns event/outbox contract; Agent 4 owns templates and send-gate.
 */

import {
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
  // Master + allowlist open would queue — still return deliveryAllowed false until
  // a separate send executor YES wires Resend. Never claim sent here.
  return {
    state: "queued",
    deliveryAllowed: false,
    idempotencyKey: draft.idempotencyKey,
  };
}
