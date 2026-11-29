/**
 * Shared APP ↔ Platform VoC history DTO (Agent 3 contract; Agent 2 consumes).
 * Never invent admin_reply_* until Core columns + reply_customer are LIVE.
 */

import type { CustomerStatus, FeedbackPriority, FeedbackType, WorkflowStatus } from "./constants";

export type VocFeedbackHistoryItemDto = {
  id: string;
  feedbackType: FeedbackType;
  title: string;
  description: string;
  priority: FeedbackPriority;
  wantsResponse: boolean;
  workflowStatus: WorkflowStatus;
  customerStatus: CustomerStatus;
  submittedAt: string;
  /** Empty string until V18-F2 + V17 RPC are LIVE and a reply exists. */
  adminReplyText: string;
  /** ISO timestamp or empty. */
  adminRepliedAt: string;
  /** Deep link into APP Share feedback history for this id. */
  deepLinkPath: string;
};

export type VocFeedbackHistoryListDto = {
  items: VocFeedbackHistoryItemDto[];
};

const MAX_REPLY = 8000;

/** Defense-in-depth for any non-React consumer — React text nodes already escape. */
export function escapeVocReplyForSafeText(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .slice(0, MAX_REPLY);
}

export function buildVocHistoryDeepLink(feedbackId: string): string {
  return `/app?feedback=${encodeURIComponent(feedbackId.trim())}`;
}

export function toVocFeedbackHistoryItemDto(row: {
  id: string;
  feedback_type: FeedbackType;
  title: string;
  description: string;
  priority: FeedbackPriority;
  wants_response: boolean;
  workflow_status: WorkflowStatus;
  customer_status: CustomerStatus;
  submitted_at: string;
  admin_reply_text?: string | null;
  admin_replied_at?: string | null;
}): VocFeedbackHistoryItemDto {
  const id = row.id.trim();
  return {
    id,
    feedbackType: row.feedback_type,
    title: row.title,
    description: row.description,
    priority: row.priority,
    wantsResponse: row.wants_response,
    workflowStatus: row.workflow_status,
    customerStatus: row.customer_status,
    submittedAt: row.submitted_at,
    adminReplyText: escapeVocReplyForSafeText(row.admin_reply_text ?? ""),
    adminRepliedAt: (row.admin_replied_at ?? "").trim(),
    deepLinkPath: buildVocHistoryDeepLink(id),
  };
}

/** Stable per-submission idempotency key — double-click / retry safe. */
export function buildVocSubmitIdempotencyKey(input: {
  actorRef: string;
  companyId: string;
  title: string;
  description: string;
  clientNonce?: string;
}): string {
  const nonce = (input.clientNonce ?? "").trim() || "default";
  const base = [
    input.actorRef.trim(),
    input.companyId.trim(),
    input.title.trim().slice(0, 120),
    input.description.trim().slice(0, 240),
    nonce,
  ].join("|");
  return `voc-submit:${base}`;
}
