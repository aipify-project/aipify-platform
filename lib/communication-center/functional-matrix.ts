/**
 * Communication Center V1 — functional completion matrix (honest status).
 * Does not claim E2E PASS without owner-authenticated Staging runs.
 */

export type MatrixStatus =
  | "code_live"
  | "partial"
  | "blocked_core"
  | "blocked_staging_gap"
  | "not_started"
  | "yes_gated";

export type MatrixRow = {
  id: string;
  summary: string;
  status: MatrixStatus;
  evidence: string;
};

export const COMMUNICATION_CENTER_FUNCTIONAL_MATRIX: readonly MatrixRow[] = [
  {
    id: "D01",
    summary: "APP shell 1560px retained",
    status: "code_live",
    evidence: "TenantCommercialMessagesPanel uses AppLayoutClasses",
  },
  {
    id: "D02-D04",
    summary: "Light Enterprise cards / hierarchy / empty states",
    status: "partial",
    evidence: "Panel upgraded; full D-system polish remains with Agent 2 visual QA",
  },
  {
    id: "D05",
    summary: "Desktop list/conversation split + mobile stack",
    status: "partial",
    evidence: "lg:grid 4/8 split; full mobile conversation back-nav still thin",
  },
  {
    id: "D06",
    summary: "Communication Center title + KPI strip from Core counts",
    status: "partial",
    evidence: "Unread + awaiting from TCM unread/list; seller/announcement KPIs need Core counts",
  },
  {
    id: "D07",
    summary: "New message + folder tabs",
    status: "partial",
    evidence: "New message compose for known sellers; announcement/groups tabs not Core-backed",
  },
  {
    id: "D08-D10",
    summary: "Thread list, conversation, composer",
    status: "partial",
    evidence: "Existing TCM Core send/list/mark_read/folder; green selected frame + icon status",
  },
  {
    id: "D11-D12",
    summary: "Announcements + groups editors",
    status: "blocked_core",
    evidence: "No parallel announcement engine; global-announcements plane separate; groups YES-gated",
  },
  {
    id: "D13",
    summary: "Seller personal panel",
    status: "partial",
    evidence: "Same panel viewerRole=seller via /app/sales-partner/messages",
  },
  {
    id: "D14",
    summary: "A11y / WCAG targets",
    status: "partial",
    evidence: "Icon+text unread; aria labels; contrast QA owner-gated",
  },
  {
    id: "D15",
    summary: "Screenshots + 50-seller visual",
    status: "yes_gated",
    evidence: "Requires Staging harness YES + owner visual QA",
  },
  {
    id: "P0-unread-sql",
    summary: "Staging unread read_at align apply",
    status: "blocked_staging_gap",
    evidence:
      "Staging missing list_presence_notifications + dedupe/is_test helpers; apply STOPPED",
  },
  {
    id: "VOC",
    summary: "Feedback → Platform Feedback Center",
    status: "partial",
    evidence:
      "submit_voc_feedback company alignment installed; row_count=0; Platform /platform/product/feedback-center",
  },
  {
    id: "T01-T30",
    summary: "Full Staging E2E matrix",
    status: "yes_gated",
    evidence: "Authorized synthetic harness not executed this pass; no false PASS",
  },
] as const;

export function listCommunicationCenterFunctionalMatrix(): readonly MatrixRow[] {
  return COMMUNICATION_CENTER_FUNCTIONAL_MATRIX;
}
