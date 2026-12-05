/**
 * Pure view helpers for the Support Center ticket list / detail.
 * No I/O — shared by the panel and unit tests.
 */

import type { PlatformSupportTicketsListItem } from "@/lib/platform-portal/support-tickets-read-adapter";
import type { SupportCenterTabId } from "./types";

export type SupportTicketCounts = {
  total: number;
  open: number;
  waiting: number;
  resolved_or_closed: number;
  /** Present when Core counts RPC includes priority aggregation. */
  critical?: number | null;
  in_progress?: number | null;
};

/** Filter the loaded list for the active tab (Mine = assigned to the viewer). */
export function filterTicketsForTab(
  items: readonly PlatformSupportTicketsListItem[],
  tab: SupportCenterTabId,
  viewerUserId: string | null | undefined,
): PlatformSupportTicketsListItem[] {
  if (tab !== "mine") return [...items];
  if (!viewerUserId) return [];
  return items.filter((item) => item.assigned_support_owner_id === viewerUserId);
}

export type SupportKpiState =
  | { state: "loading" }
  | { state: "unavailable" }
  | { state: "value"; value: number; source: "counts" | "page" };

export type SupportKpiSet = {
  open: SupportKpiState;
  inProgress: SupportKpiState;
  waiting: SupportKpiState;
  critical: SupportKpiState;
  resolved: SupportKpiState;
  /** True when at least one card is computed from the currently loaded page. */
  usesLoadedPage: boolean;
};

export type SupportKpiInput = {
  status: "loading" | "ready" | "unavailable";
  counts: SupportTicketCounts | null;
  items: readonly PlatformSupportTicketsListItem[];
  /**
   * When true, prefer page-scoped KPIs from `items` (Mine / filtered views)
   * instead of global Core counts that would disagree with the visible list.
   */
  preferPageScope?: boolean;
};

const LOADING: SupportKpiState = { state: "loading" };
const UNAVAILABLE: SupportKpiState = { state: "unavailable" };

export function isCriticalPriority(priority: string): boolean {
  const p = priority.toLowerCase();
  // Agreed Core/UI policy: critical KPI = critical|urgent only.
  // High is a separate attention class — never silently counted as critical.
  return p === "critical" || p === "urgent";
}

/**
 * Prefer Core counts aggregation when present. Page-local values are last resort
 * and must be labeled as page-scoped — never presented as global truth.
 */
export function computeSupportKpis(input: SupportKpiInput): SupportKpiSet {
  if (input.status === "loading") {
    return {
      open: LOADING,
      inProgress: LOADING,
      waiting: LOADING,
      critical: LOADING,
      resolved: LOADING,
      usesLoadedPage: false,
    };
  }
  if (input.status === "unavailable") {
    return {
      open: UNAVAILABLE,
      inProgress: UNAVAILABLE,
      waiting: UNAVAILABLE,
      critical: UNAVAILABLE,
      resolved: UNAVAILABLE,
      usesLoadedPage: false,
    };
  }

  const fromCounts = (value: number | null | undefined): SupportKpiState =>
    input.counts && typeof value === "number"
      ? { state: "value", value, source: "counts" }
      : UNAVAILABLE;

  const pageOpen = input.items.filter((i) =>
    ["new", "open", "reopened"].includes(i.status.toLowerCase()),
  ).length;
  const pageWaiting = input.items.filter((i) =>
    i.status.toLowerCase().startsWith("waiting"),
  ).length;
  const pageResolved = input.items.filter((i) =>
    ["resolved", "closed", "archived"].includes(i.status.toLowerCase()),
  ).length;
  const pageCritical = input.items.filter((i) => isCriticalPriority(i.priority)).length;
  const pageInProgress = input.items.filter((i) => i.status === "in_progress").length;

  if (input.preferPageScope) {
    return {
      open: { state: "value", value: pageOpen, source: "page" },
      inProgress: { state: "value", value: pageInProgress, source: "page" },
      waiting: { state: "value", value: pageWaiting, source: "page" },
      critical: { state: "value", value: pageCritical, source: "page" },
      resolved: { state: "value", value: pageResolved, source: "page" },
      usesLoadedPage: true,
    };
  }

  const criticalFromCounts = fromCounts(input.counts?.critical ?? null);
  const inProgressFromCounts = fromCounts(input.counts?.in_progress ?? null);

  const critical: SupportKpiState =
    criticalFromCounts.state === "value"
      ? criticalFromCounts
      : { state: "value", value: pageCritical, source: "page" };
  const inProgress: SupportKpiState =
    inProgressFromCounts.state === "value"
      ? inProgressFromCounts
      : { state: "value", value: pageInProgress, source: "page" };

  return {
    open: fromCounts(input.counts?.open),
    inProgress,
    waiting: fromCounts(input.counts?.waiting),
    critical,
    resolved: fromCounts(input.counts?.resolved_or_closed),
    usesLoadedPage:
      critical.source === "page" || inProgress.source === "page",
  };
}

/** Allowed next statuses for the status select (current status first). */
export function nextStatusOptions(
  current: string,
  transitions: Record<string, readonly string[]>,
): string[] {
  return [current, ...(transitions[current] ?? [])];
}

export type SupportTimelineEntryKind =
  | "internal_note"
  | "reply_draft"
  | "reply"
  | "customer_message"
  | "event";

export type SupportTimelineEntry = {
  id: string;
  kind: SupportTimelineEntryKind;
  text: string;
  at: string | null;
  /** Reply delivery state when the entry came from the message thread. */
  deliveryStatus: string | null;
  /** Core event_type when the row is an audit/activity entry. */
  eventType: string | null;
};

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function metadataRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Normalise the unknown `timeline` payload from the detail RPC into display
 * entries. Handles audit rows (`description`) and message-thread rows
 * (`body_text` / nested `metadata.direction`). Unknown rows are dropped.
 */
export function normalizeSupportTimeline(raw: unknown): SupportTimelineEntry[] {
  if (!Array.isArray(raw)) return [];
  const entries: SupportTimelineEntry[] = [];
  raw.forEach((row, index) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) return;
    const r = row as Record<string, unknown>;
    const meta = metadataRecord(r.metadata);
    const text = asString(r.body_text) ?? asString(r.body) ?? asString(r.description);
    if (!text) return;
    // Core contract: message-thread rows carry `direction`.
    // Audit/activity rows carry `event_type` (+ description) without direction.
    // Never promote audit text into conversation bubbles via event_type alone.
    const direction = asString(r.direction) ?? asString(meta?.direction);
    const delivery =
      asString(r.delivery_status) ?? asString(meta?.delivery_status);
    const eventType = asString(r.event_type);
    let kind: SupportTimelineEntryKind = "event";
    if (direction === "internal_note") {
      kind = "internal_note";
    } else if (direction === "inbound") {
      kind = "customer_message";
    } else if (direction === "outbound") {
      kind =
        delivery === "blocked_unconfigured" || delivery === "draft"
          ? "reply_draft"
          : "reply";
    } else if (!direction && eventType) {
      kind = "event";
    }
    entries.push({
      id: asString(r.id) ?? `row-${index}`,
      kind,
      text,
      at: asString(r.created_at) ?? asString(r.at),
      deliveryStatus: delivery,
      eventType,
    });
  });
  return entries;
}

export type SupportTimelinePageMeta = {
  hasMore: boolean;
  nextBefore: string | null;
  nextBeforeId: string | null;
  limit: number;
};

/** Parse Core `timeline_page` / timeline RPC `page` cursor metadata. */
export function parseSupportTimelinePage(raw: unknown): SupportTimelinePageMeta {
  const empty: SupportTimelinePageMeta = {
    hasMore: false,
    nextBefore: null,
    nextBeforeId: null,
    limit: 100,
  };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return empty;
  const page = raw as Record<string, unknown>;
  const cursor =
    page.next_cursor && typeof page.next_cursor === "object" && !Array.isArray(page.next_cursor)
      ? (page.next_cursor as Record<string, unknown>)
      : null;
  const limit = typeof page.limit === "number" && page.limit > 0 ? page.limit : 100;
  return {
    hasMore: page.has_more === true,
    nextBefore:
      typeof cursor?.before === "string"
        ? cursor.before
        : typeof page.before === "string"
          ? page.before
          : null,
    nextBeforeId:
      typeof cursor?.before_id === "string"
        ? cursor.before_id
        : typeof page.before_id === "string"
          ? page.before_id
          : null,
    limit,
  };
}

/** Full ticket text from a detail payload (falls back to the list preview). */
export function resolveTicketDescription(
  detailItem: Record<string, unknown> | null | undefined,
  fallbackPreview: string,
): string {
  const full = detailItem ? asString(detailItem.description) : null;
  return full ?? fallbackPreview;
}

const CONVERSATION_KINDS: ReadonlySet<SupportTimelineEntryKind> = new Set([
  "customer_message",
  "reply",
  "internal_note",
]);

function normalizeCompareText(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * Split timeline into conversation bubbles vs technical activity, and keep the
 * original customer request visible even when only the ticket description exists.
 * Conversation is newest-first (owner design: latest message at top).
 */
export function buildSupportConversationView(
  entries: SupportTimelineEntry[],
  description: string,
): {
  originalRequest: SupportTimelineEntry | null;
  conversation: SupportTimelineEntry[];
  activity: SupportTimelineEntry[];
} {
  const conversationRaw = entries.filter((e) => CONVERSATION_KINDS.has(e.kind));
  const activity = entries
    .filter((e) => !CONVERSATION_KINDS.has(e.kind))
    .slice()
    .sort((a, b) => {
      const ta = a.at ? Date.parse(a.at) : 0;
      const tb = b.at ? Date.parse(b.at) : 0;
      if (tb !== ta) return tb - ta;
      return b.id.localeCompare(a.id);
    });

  const desc = description.trim();
  const descNorm = desc ? normalizeCompareText(desc) : "";
  const hasMatchingCustomer = Boolean(
    descNorm &&
      conversationRaw.some(
        (e) =>
          e.kind === "customer_message" &&
          normalizeCompareText(e.text) === descNorm,
      ),
  );

  const originalRequest: SupportTimelineEntry | null =
    desc && !hasMatchingCustomer
      ? {
          id: "original-request",
          kind: "customer_message",
          text: desc,
          at: null,
          deliveryStatus: null,
          eventType: null,
        }
      : desc && hasMatchingCustomer
        ? conversationRaw.find(
            (e) =>
              e.kind === "customer_message" &&
              normalizeCompareText(e.text) === descNorm,
          ) ?? null
        : conversationRaw.find((e) => e.kind === "customer_message") ?? null;

  const conversation = conversationRaw
    .filter((e) => !(originalRequest && e.id === originalRequest.id))
    .slice()
    .sort((a, b) => {
      const ta = a.at ? Date.parse(a.at) : 0;
      const tb = b.at ? Date.parse(b.at) : 0;
      if (tb !== ta) return tb - ta;
      return b.id.localeCompare(a.id);
    });

  return { originalRequest, conversation, activity };
}

/** Short, display-only ticket reference. */
export function ticketReference(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

/**
 * Minimal list-shaped ticket built from a detail payload — used when a ticket
 * is opened directly (deep link) and is not on the currently loaded list page.
 */
export function ticketFromDetailItem(
  id: string,
  item: Record<string, unknown> | null | undefined,
): PlatformSupportTicketsListItem | null {
  if (!item) return null;
  const title = str(item.title);
  if (!title) return null;
  const updated = str(item.updated_at, str(item.created_at));
  return {
    id,
    company_id: str(item.company_id),
    company_name: typeof item.company_name === "string" ? item.company_name : null,
    title,
    description_preview: str(item.description_preview, str(item.description)),
    category: str(item.category, "general"),
    priority: str(item.priority, "normal"),
    status: str(item.status, "open"),
    channel: str(item.channel, "app_portal"),
    source_locale: null,
    related_module: typeof item.related_module === "string" ? item.related_module : null,
    assigned_support_owner_id:
      typeof item.assigned_support_owner_id === "string"
        ? item.assigned_support_owner_id
        : null,
    attachment_count: Number(item.attachment_count) || 0,
    created_at: str(item.created_at, updated),
    updated_at: updated,
    resolved_at: typeof item.resolved_at === "string" ? item.resolved_at : null,
  };
}
