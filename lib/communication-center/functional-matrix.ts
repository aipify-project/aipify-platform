/**
 * Communication Center V1 — functional completion matrix (honest status).
 * Does not claim E2E PASS without owner-authenticated Staging runs / owner visual QA.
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
    status: "code_live",
    evidence: "Surface cards + empty CTA; unavailable KPIs use localized copy (no dash placeholders)",
  },
  {
    id: "D05",
    summary: "Desktop list/conversation split + mobile stack",
    status: "code_live",
    evidence: "lg:grid 4/8; mobile hides list when conversation open + back control",
  },
  {
    id: "D06",
    summary: "Communication Center title + KPI strip from Core counts",
    status: "code_live",
    evidence: "Unread/awaiting from TCM; sellers from sales-partner directory snapshot; announcements from Communications Core when found",
  },
  {
    id: "D07",
    summary: "New message + folder tabs",
    status: "code_live",
    evidence: "Compose uses active seller directory; inbox/sent/archive/trash live; drafts/scheduled link to existing Communications surface",
  },
  {
    id: "D08-D10",
    summary: "Thread list, conversation, composer",
    status: "code_live",
    evidence: "TCM Core send/list/mark_read/folder; green selected frame + icon+text status",
  },
  {
    id: "D11",
    summary: "Announcements editor",
    status: "partial",
    evidence: "Reuses /app/communications + /api/app/communications (no parallel SoR); in-panel editor not duplicated",
  },
  {
    id: "D12",
    summary: "Seller groups editors",
    status: "yes_gated",
    evidence: "Staging seller-groups Core SQL sealed (SHA256 in YES pack); CTA stays disabled until YES_APPLY_STAGING_TCM_SELLER_GROUPS_CORE_V1",
  },
  {
    id: "D13",
    summary: "Seller personal panel",
    status: "code_live",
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
    evidence: "Bounded Staging harness available; owner visual QA still required for VISUAL_QA_COMPLETE",
  },
  {
    id: "P0-unread-sql",
    summary: "Presence unread read_at align (Staging + Production)",
    status: "code_live",
    evidence: "Staging list+inbox PASS earlier; Production list+inbox unread align applied this closure",
  },
  {
    id: "VOC",
    summary: "Feedback → Platform Feedback Center",
    status: "code_live",
    evidence: "Staging VOC E2E PASS; Production VOC Core minimal sync applied (insights/helpers/notify/active admin)",
  },
  {
    id: "T01-T30",
    summary: "Full Staging E2E matrix",
    status: "partial",
    evidence: "Harness T01–T18/T26–T29 PASS; T19–T25 DEFERRED until seller-groups apply; T30 owner visual QA separate",
  },
] as const;

export function listCommunicationCenterFunctionalMatrix(): readonly MatrixRow[] {
  return COMMUNICATION_CENTER_FUNCTIONAL_MATRIX;
}
