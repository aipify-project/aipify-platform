/**
 * VoC admin reply → APP history/notification contract (Agent 3).
 * Does not invent reply storage — Production schema has no reply text column yet.
 * Uses shared system email outbox (transport OFF). Never mixes with support tickets.
 */

import {
  enqueueSystemEmailOutbox,
  type SystemEmailOutboxState,
} from "@/lib/communication/system-email-outbox";
import {
  SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
  prepareSharedSystemEmailEvent,
  type SharedSystemEmailLocale,
} from "@/lib/communication/shared-system-email-events";

export const VOC_REPLY_CHANNEL = "voice_of_the_customer" as const;
export const VOC_REPLY_TRANSPORT_ALLOWED = SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED;

export type VocAdminReplyDraft = {
  feedbackId: string;
  /** Opaque actor — never email. */
  adminActorRef: string;
  /** Opaque recipient — never email. */
  recipientRef: string;
  tenantBrandKey: string;
  locale: SharedSystemEmailLocale;
  wantsResponse: boolean;
  /** Reply body — validated client/server; persistence requires SQL YES. */
  replyText: string;
  idempotencyKey?: string;
};

export type VocAdminReplyPrepareResult =
  | {
      ok: false;
      error:
        | "wants_response_false"
        | "empty_reply"
        | "missing_ids"
        | "reply_persistence_unavailable";
    }
  | {
      ok: true;
      /** Persistence still blocked until YES SQL adds reply columns + RPC action. */
      persistenceReady: false;
      notification: {
        state: SystemEmailOutboxState;
        deliveryAllowed: false;
        idempotencyKey: string;
        event: "feedback_admin_reply";
      };
      deepLinkPath: string;
    };

const MAX_REPLY_CHARS = 8000;

export function sanitizeVocAdminReplyText(raw: string): string {
  return raw.trim().slice(0, MAX_REPLY_CHARS);
}

/**
 * Prepare a VoC reply for Core persistence + in-app notification.
 * Returns persistenceReady=false until owner YES applies reply schema.
 * Transport remains suppressed.
 */
export function prepareVocAdminReply(input: VocAdminReplyDraft): VocAdminReplyPrepareResult {
  const feedbackId = input.feedbackId.trim();
  const recipientRef = input.recipientRef.trim();
  const replyText = sanitizeVocAdminReplyText(input.replyText);

  if (!feedbackId || !recipientRef || !input.adminActorRef.trim()) {
    return { ok: false, error: "missing_ids" };
  }
  if (!input.wantsResponse) {
    return { ok: false, error: "wants_response_false" };
  }
  if (!replyText) {
    return { ok: false, error: "empty_reply" };
  }

  // Schema today: status workflow only — no reply_text column on Production.
  // Do not fake success; require YES_REQUIRED_voc_feedback_admin_reply_v16.sql.
  const draft = prepareSharedSystemEmailEvent({
    event: "feedback_admin_reply",
    locale: input.locale,
    tenantBrandKey: input.tenantBrandKey,
    recipientRef,
    correlationId: input.idempotencyKey?.trim() || `voc-reply:${feedbackId}`,
  });
  const queued = enqueueSystemEmailOutbox(draft);

  return {
    ok: true,
    persistenceReady: false,
    notification: {
      state: queued.state,
      deliveryAllowed: false,
      idempotencyKey: queued.idempotencyKey,
      event: "feedback_admin_reply",
    },
    deepLinkPath: `/app?feedback=${encodeURIComponent(feedbackId)}`,
  };
}

export function assertVocReplyEmailNotSent(): void {
  if (VOC_REPLY_TRANSPORT_ALLOWED) {
    throw new Error("voc_reply_transport_unexpectedly_open");
  }
}
