import { compareTimestampsDesc, formatPlatformDateTimeClock } from "@/lib/platform-presentation-quality";
import type {
  SupportConversationEntry,
  SupportRequestDetail,
  SupportRequestItem,
  SupportRequestMessage,
  SupportRequestPriority,
  SupportRequestStatus,
  SupportInboxView,
} from "./types";

export function supportTicketReference(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

export function formatSupportActivityAt(
  value: string | null | undefined,
  locale: string,
): string {
  return formatPlatformDateTimeClock(value, {
    locale,
    emptyFallback: "—",
    invalidFallback: "—",
  });
}

/**
 * Status tone for icon+text chips.
 * Resolved = soft green. Closed/archived = neutral grey (ended, not “success”).
 */
export function supportStatusTone(
  status: SupportRequestStatus,
): "open" | "waiting" | "resolved" | "closed" | "neutral" {
  switch (status) {
    case "waiting_for_customer":
    case "waiting_for_aipify":
      return "waiting";
    case "resolved":
      return "resolved";
    case "closed":
    case "archived":
      return "closed";
    case "open":
    case "in_review":
    case "reopened":
      return "open";
    default:
      return "neutral";
  }
}

export function supportPriorityTone(
  priority: SupportRequestPriority,
): "low" | "medium" | "high" | "urgent" {
  return priority;
}

export const SUPPORT_INBOX_VIEW_STATUSES: Record<SupportInboxView, SupportRequestStatus[] | null> = {
  all: null,
  open: ["open", "in_review", "waiting_for_aipify", "reopened"],
  waiting: ["waiting_for_customer"],
  closed: ["resolved", "closed", "archived"],
};

export function filterItemsByInboxView(
  items: SupportRequestItem[],
  view: SupportInboxView,
): SupportRequestItem[] {
  const allowed = SUPPORT_INBOX_VIEW_STATUSES[view];
  if (!allowed) return items;
  return items.filter((item) => allowed.includes(item.status));
}

export function sortItemsByActivityDesc(items: SupportRequestItem[]): SupportRequestItem[] {
  return [...items].sort((a, b) => compareTimestampsDesc(a.updated_at, b.updated_at));
}

export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

/**
 * Build a customer-visible conversation.
 * Prefer Core `messages` when present; otherwise description + compact status lines.
 * Never include internal notes or draft content.
 */
export function buildSupportConversation(
  detail: SupportRequestDetail,
  labels: {
    customerFallback: string;
    aipifyName: string;
    systemName: string;
    openingMessage: string;
    statusChanged: string;
    requestCreated?: string;
    statusLabels?: Partial<Record<SupportRequestStatus, string>>;
  },
): SupportConversationEntry[] {
  const req = detail.request;
  if (!req) return [];

  const entries: SupportConversationEntry[] = [];

  const messages = detail.messages ?? [];
  const openingBody = (req.description_full || req.description || "").trim();
  const visibleMessages = messages.filter(
    (message) => !message.visibility || message.visibility === "customer_visible",
  );

  // Always keep the original customer submission visible. After Platform replies,
  // Core often has only reply rows in messages[] while the opening text remains
  // on the request description — never drop that chronology.
  const openingAlreadyPresent =
    openingBody.length > 0 &&
    visibleMessages.some((message) => {
      const body = (message.body || "").trim();
      const role = (message.author_role || "").toLowerCase();
      const isCustomer =
        !role ||
        (!role.includes("platform") &&
          !role.includes("support") &&
          !role.includes("aipify") &&
          role !== "agent");
      return isCustomer && body === openingBody;
    });

  if (openingBody.length > 0 && !openingAlreadyPresent) {
    entries.push({
      id: `opening:${req.id}`,
      kind: "message",
      side: "customer",
      author_name: req.created_by || labels.customerFallback,
      body: openingBody,
      created_at: req.created_at,
    });
  } else if (visibleMessages.length === 0) {
    entries.push({
      id: `opening:${req.id}`,
      kind: "message",
      side: "customer",
      author_name: req.created_by || labels.customerFallback,
      body: openingBody || labels.openingMessage,
      created_at: req.created_at,
    });
  }

  for (const message of visibleMessages) {
    entries.push(messageToEntry(message, labels));
  }

  for (const event of detail.status_history ?? []) {
    if (!event.at) continue;
    entries.push({
      id: `status:${event.at}:${event.status}`,
      kind: "status",
      side: "system",
      author_name: labels.systemName,
      body: localizeSupportSystemEvent(event.description, event.status, labels),
      created_at: event.at,
      status: event.status,
    });
  }

  // Deduplicate by id; newest first.
  const seen = new Set<string>();
  const unique = entries.filter((entry) => {
    if (seen.has(entry.id)) return false;
    seen.add(entry.id);
    return true;
  });
  unique.sort((a, b) => compareTimestampsDesc(a.created_at, b.created_at));
  return unique;
}

function messageToEntry(
  message: SupportRequestMessage,
  labels: { customerFallback: string; aipifyName: string },
): SupportConversationEntry {
  const role = (message.author_role || "").toLowerCase();
  const isAipify =
    role.includes("platform") ||
    role.includes("support") ||
    role.includes("aipify") ||
    role === "agent";
  return {
    id: message.id,
    kind: "message",
    side: isAipify ? "aipify" : "customer",
    author_name:
      message.author_name ||
      (isAipify ? labels.aipifyName : labels.customerFallback),
    body: message.body,
    created_at: message.created_at,
  };
}

export function lastVisiblePreview(item: SupportRequestItem): string {
  const excerpt = item.last_message_excerpt?.trim();
  if (excerpt) return excerpt;
  return item.description?.trim() || "";
}

/**
 * Never surface raw English Core event text to customers.
 * Prefer localized templates; keep unknown non-English/non-technical descriptions.
 */
export function localizeSupportSystemEvent(
  description: string | null | undefined,
  status: SupportRequestStatus | string | null | undefined,
  labels: {
    openingMessage: string;
    statusChanged: string;
    requestCreated?: string;
    statusLabels?: Partial<Record<SupportRequestStatus, string>>;
  },
): string {
  const raw = (description ?? "").trim();
  const statusKey = (status ?? "") as SupportRequestStatus;
  const statusLabel =
    (labels.statusLabels && statusKey in labels.statusLabels
      ? labels.statusLabels[statusKey]
      : null) || String(status ?? "").replace(/_/g, " ");

  const normalized = raw.toLowerCase();
  if (
    !raw ||
    normalized === "support request created" ||
    normalized.startsWith("support request created")
  ) {
    return labels.requestCreated ?? labels.openingMessage;
  }
  if (
    normalized.startsWith("status updated") ||
    normalized.startsWith("status changed") ||
    /^status\s+updated\s+to\b/i.test(raw)
  ) {
    return statusLabel
      ? `${labels.statusChanged}: ${statusLabel}`
      : labels.statusChanged;
  }
  // Drop technical English Core leftovers; keep customer-authored or already-localized lines.
  if (/^[A-Za-z][A-Za-z0-9 _:-]+$/.test(raw) && /\b(status|request|created|updated|closed)\b/i.test(raw)) {
    return statusLabel
      ? `${labels.statusChanged}: ${statusLabel}`
      : labels.statusChanged;
  }
  return raw;
}
