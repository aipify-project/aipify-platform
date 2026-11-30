/**
 * VoC admin reply → APP history/notification contract (Agent 3).
 * Canonical Core action: reply_customer (after V18-F2 columns + V17 RPC YES).
 * Uses shared system email outbox (transport OFF). Never mixes with support tickets.
 */

import {
  enqueueSystemEmailOutbox,
  type SystemEmailOutboxState,
} from "@/lib/communication/system-email-outbox";
import {
  SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
  prepareSharedSystemEmailEvent,
  type SharedSystemEmailLocale,
} from "@/lib/communication/shared-system-email-events";

export const VOC_REPLY_CHANNEL = "voice_of_the_customer" as const;
export const VOC_REPLY_ACTION = "reply_customer" as const;
/** Provider send arm — transport master alone must not email VoC replies. */
export const VOC_REPLY_TRANSPORT_ALLOWED = SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED;

/** Agent 2 V18-F2 schema candidate — columns only. */
export const VOC_REPLY_SCHEMA_CANDIDATE = {
  path: "docs/platform/sql-candidates/voc_feedback_admin_reply_text_v1.sql",
  sha256: "3107403072bb247da33a00ba486acae62e9dbeec63b7536657597ea5134255a2",
} as const;

/** Agent 3 RPC candidate — reply_customer + history fields. */
export const VOC_REPLY_RPC_CANDIDATE = {
  path: "docs/sql-candidates/YES_REQUIRED_voc_feedback_reply_customer_rpc_v17.sql",
  sha256: "b2a09b5db2d98b3c707f58db72eb3ec4cd36f0ce268a0ad7d1c5533141139765"
} as const;

/**
 * Production Core postflight (2026-11-29): admin_reply_* columns + reply_customer LIVE.
 * Flip only after verified Production apply — never from local fixtures alone.
 */
export const VOC_CORE_REPLY_READY = true as const;

export type VocAdminReplyDraft = {
  feedbackId: string;
  /** Opaque actor — never email. */
  adminActorRef: string;
  /** Opaque recipient — never email. */
  recipientRef: string;
  tenantBrandKey: string;
  locale: SharedSystemEmailLocale;
  wantsResponse: boolean;
  replyText: string;
  idempotencyKey?: string;
  /** Override Core readiness; defaults to VOC_CORE_REPLY_READY. */
  coreReplyReady?: boolean;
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
      persistenceReady: boolean;
      action: typeof VOC_REPLY_ACTION;
      rpcPayload: {
        action: typeof VOC_REPLY_ACTION;
        feedback_id: string;
        reply_text: string;
      };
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
 * persistenceReady follows coreReplyReady (false until V18-F2 + V17 RPC applied).
 * Transport remains suppressed.
 */
export function prepareVocAdminReply(input: VocAdminReplyDraft): VocAdminReplyPrepareResult {
  const feedbackId = input.feedbackId.trim();
  const recipientRef = input.recipientRef.trim();
  const replyText = sanitizeVocAdminReplyText(input.replyText);
  const coreReplyReady = input.coreReplyReady ?? VOC_CORE_REPLY_READY;

  if (!feedbackId || !recipientRef || !input.adminActorRef.trim()) {
    return { ok: false, error: "missing_ids" };
  }
  if (!input.wantsResponse) {
    return { ok: false, error: "wants_response_false" };
  }
  if (!replyText) {
    return { ok: false, error: "empty_reply" };
  }
  if (!coreReplyReady) {
    return { ok: false, error: "reply_persistence_unavailable" };
  }

  const draft = prepareSharedSystemEmailEvent({
    event: "feedback_admin_reply",
    locale: input.locale,
    tenantBrandKey: input.tenantBrandKey,
    recipientRef,
    correlationId: input.idempotencyKey?.trim() || `voc-reply:${feedbackId}:${replyText.slice(0, 32)}`,
  });
  const queued = enqueueSystemEmailOutbox(draft);

  return {
    ok: true,
    persistenceReady: true,
    action: VOC_REPLY_ACTION,
    rpcPayload: {
      action: VOC_REPLY_ACTION,
      feedback_id: feedbackId,
      reply_text: replyText,
    },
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
