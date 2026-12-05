/**
 * Platform Support — APP ticket SoT READ adapter (Phase A / inactive).
 *
 * Server-side only. Calls proposed Core RPCs only when both the apply flag and
 * the feature gate are true. Until then: fail-closed — no fake tickets, no
 * legacy queue mixing, no service-role bypass.
 *
 * Core RPCs (NOT_APPLIED until named apply YES):
 *   list_platform_app_portal_support_requests
 *   get_platform_app_portal_support_request
 *   get_platform_app_portal_support_request_counts
 */

import {
  APP_PORTAL_SUPPORT_CHANNEL_VALUES,
  PLATFORM_SUPPORT_FOUR_CHANNEL_MAPPING_PLAN,
  PLATFORM_SUPPORT_TICKETS_READ_RPCS,
  PLATFORM_SUPPORT_TICKETS_READ_ROLES,
  PLATFORM_SUPPORT_TICKETS_READ_UI_WIRED,
} from "./support-tickets-cross-tenant-read-contract";

import { resolveSupportCenterStagingLiveGates } from "@/lib/platform-portal/support-center/staging-core-activation";
import {
  isInventedSupportProductLabel,
  parseProvenSupportIdentity,
} from "@/lib/platform-portal/support-identity-proof";

/**
 * Compile-time Production default remains closed.
 * Live Staging binding is resolved at runtime via Staging Core project ref.
 */
export const PLATFORM_SUPPORT_TICKETS_READ_FEATURE_GATE = false;

export function isPlatformSupportTicketsReadFeatureGateOn(): boolean {
  return resolveSupportCenterStagingLiveGates().readFeatureGate;
}

export const PLATFORM_SUPPORT_TICKETS_READ_ADAPTER_ID =
  "platform_support_tickets_read_adapter_v1" as const;

export type PlatformSupportTicketsReadDenialCode =
  | "feature_gate_off"
  | "rpc_not_applied"
  | "ui_not_wired"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "invalid_argument"
  | "rpc_unavailable"
  | "unknown";

export type PlatformSupportTicketsListParams = {
  status?: string | null;
  channel?: string | null;
  category?: string | null;
  priority?: string | null;
  companyId?: string | null;
  dateFrom?: string | null;
  dateTo?: string | null;
  search?: string | null;
  sort?: string | null;
  page?: number | null;
  pageSize?: number | null;
  /** Server-side Mine filter (auth user id). Null = all tickets. */
  assignedSupportOwnerId?: string | null;
};

export type PlatformSupportTicketsListItem = {
  id: string;
  company_id: string;
  company_name: string | null;
  title: string;
  description_preview: string;
  category: string;
  priority: string;
  status: string;
  channel: string;
  source_locale: null;
  related_module: string | null;
  assigned_support_owner_id: string | null;
  attachment_count: number;
  /** Optional identity enrichment — parsed from Core when present, otherwise null (never invented). */
  customer_id?: string | null;
  product_label?: string | null;
  avatar_url?: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
};

function nonEmptyStringOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function asProvenCount(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return Math.floor(value);
}

/**
 * Normalises one raw RPC list row. Identity enrichment fields are copied only when Core
 * returns a non-empty string; otherwise they are null — nothing is derived or invented.
 */
export function parsePlatformSupportTicketListItem(
  raw: unknown,
): PlatformSupportTicketsListItem {
  const row = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    ...(row as unknown as PlatformSupportTicketsListItem),
    customer_id: nonEmptyStringOrNull(row.customer_id),
    product_label: nonEmptyStringOrNull(row.product_label),
    avatar_url: nonEmptyStringOrNull(row.avatar_url),
  };
}

export type PlatformSupportTicketsReadDenied = {
  ok: false;
  code: PlatformSupportTicketsReadDenialCode;
  message: string;
  source: "app_portal_support_requests";
  rpcConnected: boolean;
  featureGate: boolean;
  uiWired: boolean;
  live: false;
};

export type PlatformSupportTicketsListOk = {
  ok: true;
  live: true;
  source: "app_portal_support_requests";
  privacy_note: string;
  channel_values: readonly string[];
  items: PlatformSupportTicketsListItem[];
  pagination: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
  filters: Record<string, unknown>;
};

export type PlatformSupportTicketsGetOk = {
  ok: true;
  live: true;
  found: true;
  source: "app_portal_support_requests";
  privacy_note: string;
  item: Record<string, unknown>;
  timeline: unknown[];
  timeline_page: Record<string, unknown> | null;
};

export type PlatformSupportTicketsCountsOk = {
  ok: true;
  live: true;
  source: "app_portal_support_requests";
  privacy_note: string;
  counts: {
    total: number;
    open: number;
    waiting: number;
    resolved_or_closed: number;
    waiting_for_aipify: number | null;
    needs_attention: number | null;
    critical: number | null;
    in_progress: number | null;
  };
};

/**
 * Product-facing channel link status for the four intended inboxes.
 * Only values with confirmed ticket ingest are linked.
 */
export const PLATFORM_SUPPORT_PRODUCT_CHANNEL_LINK = {
  aipify_public_site: {
    desiredLabel: PLATFORM_SUPPORT_FOUR_CHANNEL_MAPPING_PLAN.public_aipify_site.desiredLabel,
    linked: false as const,
    status: "NOT_LINKED" as const,
    sotChannels: [] as const,
    note: PLATFORM_SUPPORT_FOUR_CHANNEL_MAPPING_PLAN.public_aipify_site.today,
  },
  kompis_web: {
    desiredLabel: PLATFORM_SUPPORT_FOUR_CHANNEL_MAPPING_PLAN.kompis_web.desiredLabel,
    linked: false as const,
    status: "NOT_LINKED" as const,
    sotChannels: [] as const,
    note: PLATFORM_SUPPORT_FOUR_CHANNEL_MAPPING_PLAN.kompis_web.today,
  },
  kompis_bedrift_app: {
    desiredLabel: PLATFORM_SUPPORT_FOUR_CHANNEL_MAPPING_PLAN.kompis_bedrift_app.desiredLabel,
    linked: true as const,
    status: "LINKED_SOT" as const,
    sotChannels: ["app_portal"] as const,
    note: PLATFORM_SUPPORT_FOUR_CHANNEL_MAPPING_PLAN.kompis_bedrift_app.today,
  },
  sellers_partners: {
    desiredLabel: PLATFORM_SUPPORT_FOUR_CHANNEL_MAPPING_PLAN.sellers_partners.desiredLabel,
    linked: false as const,
    status: "NOT_LINKED" as const,
    sotChannels: [] as const,
    note: PLATFORM_SUPPORT_FOUR_CHANNEL_MAPPING_PLAN.sellers_partners.today,
  },
} as const;

/** Allowed Core channel filter values only — never invent product labels as filters. */
export const PLATFORM_SUPPORT_ALLOWED_CHANNEL_FILTERS =
  APP_PORTAL_SUPPORT_CHANNEL_VALUES;

export function canInvokePlatformSupportTicketsReadRpc(): boolean {
  const gates = resolveSupportCenterStagingLiveGates();
  return gates.readRpcConnected && gates.readFeatureGate;
}

export function getPlatformSupportTicketsReadGateState() {
  const gates = resolveSupportCenterStagingLiveGates();
  return {
    adapterId: PLATFORM_SUPPORT_TICKETS_READ_ADAPTER_ID,
    rpcConnected: gates.readRpcConnected,
    featureGate: gates.readFeatureGate,
    uiWired: PLATFORM_SUPPORT_TICKETS_READ_UI_WIRED,
    live: canInvokePlatformSupportTicketsReadRpc(),
    stagingBound: gates.stagingBound,
    allowedRoles: PLATFORM_SUPPORT_TICKETS_READ_ROLES,
    rpcNames: PLATFORM_SUPPORT_TICKETS_READ_RPCS,
    allowedChannelFilters: PLATFORM_SUPPORT_ALLOWED_CHANNEL_FILTERS,
    productChannelLink: PLATFORM_SUPPORT_PRODUCT_CHANNEL_LINK,
    sourceLocaleInvent: false as const,
  };
}

function deny(
  code: PlatformSupportTicketsReadDenialCode,
  message: string,
): PlatformSupportTicketsReadDenied {
  const gates = resolveSupportCenterStagingLiveGates();
  return {
    ok: false,
    code,
    message,
    source: "app_portal_support_requests",
    rpcConnected: gates.readRpcConnected,
    featureGate: gates.readFeatureGate,
    uiWired: PLATFORM_SUPPORT_TICKETS_READ_UI_WIRED,
    live: false,
  };
}

export function denyInactivePlatformSupportTicketsRead(): PlatformSupportTicketsReadDenied {
  const gates = resolveSupportCenterStagingLiveGates();
  if (!gates.readRpcConnected) {
    return deny(
      "rpc_not_applied",
      "APP ticket SoT read RPCs are not applied on Core yet.",
    );
  }
  if (!gates.readFeatureGate) {
    return deny(
      "feature_gate_off",
      "Platform Support ticket read feature gate is off.",
    );
  }
  return deny("unknown", "Platform Support ticket read is inactive.");
}

function isAccessDeniedMessage(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes("platform portal access denied") ||
    m.includes("access denied") ||
    m.includes("not authorized") ||
    m.includes("permission") ||
    m.includes("forbidden")
  );
}

function isMissingRpcMessage(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes("could not find the function") ||
    (m.includes("function") && m.includes("does not exist")) ||
    m.includes("42883") ||
    m.includes("pgrst202")
  );
}

function clampPageSize(raw: number | null | undefined): number {
  const n = Number.isFinite(raw as number) ? Math.trunc(raw as number) : 25;
  return Math.min(Math.max(n, 1), 50);
}

function clampPage(raw: number | null | undefined): number {
  const n = Number.isFinite(raw as number) ? Math.trunc(raw as number) : 1;
  return Math.max(n, 1);
}

function normalizeChannelFilter(
  channel: string | null | undefined,
): string | null | PlatformSupportTicketsReadDenied {
  if (channel == null || String(channel).trim() === "") return null;
  const value = String(channel).trim();
  if (
    !(PLATFORM_SUPPORT_ALLOWED_CHANNEL_FILTERS as readonly string[]).includes(
      value,
    )
  ) {
    return deny(
      "invalid_argument",
      "Channel filter must be an existing SoT channel value.",
    );
  }
  return value;
}

/** Minimal RPC surface — accepts SupabaseClient or test stubs. */
type RpcClient = {
  // Intentionally loose: supabase-js returns a thenable builder, not Promise.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rpc: (fn: string, args?: Record<string, unknown>) => any;
};

/**
 * List APP SoT tickets for Platform operators.
 * Fail-closed while RPC/gate inactive — never returns placeholder rows.
 */
export async function listPlatformSupportTickets(
  supabase: RpcClient,
  params: PlatformSupportTicketsListParams = {},
): Promise<PlatformSupportTicketsListOk | PlatformSupportTicketsReadDenied> {
  if (!canInvokePlatformSupportTicketsReadRpc()) {
    return denyInactivePlatformSupportTicketsRead();
  }

  const channel = normalizeChannelFilter(params.channel);
  if (channel && typeof channel === "object" && channel.ok === false) {
    return channel;
  }

  const assignedOwner =
    params.assignedSupportOwnerId &&
    /^[0-9a-f-]{36}$/i.test(params.assignedSupportOwnerId)
      ? params.assignedSupportOwnerId
      : null;

  const baseArgs = {
    p_status: params.status ?? null,
    p_channel: channel,
    p_category: params.category ?? null,
    p_priority: params.priority ?? null,
    p_company_id: params.companyId ?? null,
    p_date_from: params.dateFrom ?? null,
    p_date_to: params.dateTo ?? null,
    p_search: params.search ?? null,
    p_sort: params.sort ?? null,
    p_page: clampPage(params.page),
    p_page_size: clampPageSize(params.pageSize),
  };

  let data: unknown;
  let error: { message?: string } | null = null;
  let mineFilterServerApplied = false;

  {
    const first = await supabase.rpc("list_platform_app_portal_support_requests", {
      ...baseArgs,
      ...(assignedOwner
        ? { p_assigned_support_owner_id: assignedOwner }
        : {}),
    });
    data = first.data;
    error = first.error;
    if (
      error &&
      assignedOwner &&
      /p_assigned_support_owner_id|could not find the function|pgrst202|42883/i.test(
        error.message ?? "",
      )
    ) {
      // Older Core without assignee param — retry and mark client filter needed.
      const second = await supabase.rpc(
        "list_platform_app_portal_support_requests",
        baseArgs,
      );
      data = second.data;
      error = second.error;
      mineFilterServerApplied = false;
    } else if (!error && assignedOwner) {
      mineFilterServerApplied = true;
    }
  }

  if (error) {
    const message = error.message ?? "";
    if (isAccessDeniedMessage(message)) {
      return deny("forbidden", "Forbidden");
    }
    if (isMissingRpcMessage(message)) {
      return deny("rpc_unavailable", "Support ticket read RPC is unavailable.");
    }
    return deny("unknown", "Unable to list support tickets.");
  }

  const row =
    data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null;
  if (!row || row.ok !== true) {
    return deny("unknown", "Unable to list support tickets.");
  }

  let items: PlatformSupportTicketsListItem[] = Array.isArray(row.items)
    ? row.items.map(parsePlatformSupportTicketListItem)
    : [];
  // Fallback client Mine filter only when Core lacks assignee param.
  if (assignedOwner && !mineFilterServerApplied) {
    items = items.filter((item) => item.assigned_support_owner_id === assignedOwner);
  }
  const pagination =
    row.pagination && typeof row.pagination === "object"
      ? (row.pagination as Record<string, unknown>)
      : {};

  return {
    ok: true,
    live: true,
    source: "app_portal_support_requests",
    privacy_note:
      typeof row.privacy_note === "string"
        ? row.privacy_note
        : "Platform Support read of APP ticket SoT.",
    channel_values: APP_PORTAL_SUPPORT_CHANNEL_VALUES,
    items,
    pagination: {
      page: Number(pagination.page) || 1,
      page_size: Number(pagination.page_size) || 25,
      total: mineFilterServerApplied
        ? Number(pagination.total) || 0
        : assignedOwner
          ? items.length
          : Number(pagination.total) || 0,
      total_pages: Number(pagination.total_pages) || 0,
    },
    filters: {
      ...(row.filters && typeof row.filters === "object"
        ? (row.filters as Record<string, unknown>)
        : {}),
      assigned_support_owner_id: assignedOwner,
      mine_filter_server_applied: mineFilterServerApplied,
    },
  };
}

export async function getPlatformSupportTicket(
  supabase: RpcClient,
  id: string | null | undefined,
): Promise<
  | PlatformSupportTicketsGetOk
  | PlatformSupportTicketsReadDenied
  | (PlatformSupportTicketsReadDenied & { found: false })
> {
  if (!canInvokePlatformSupportTicketsReadRpc()) {
    return denyInactivePlatformSupportTicketsRead();
  }

  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    return {
      ...deny("not_found", "Support ticket not found."),
      found: false as const,
    };
  }

  const { data, error } = await supabase.rpc(
    "get_platform_app_portal_support_request",
    { p_id: id },
  );

  if (error) {
    const message = error.message ?? "";
    if (isAccessDeniedMessage(message)) {
      return deny("forbidden", "Forbidden");
    }
    if (isMissingRpcMessage(message)) {
      return deny("rpc_unavailable", "Support ticket read RPC is unavailable.");
    }
    return deny("unknown", "Unable to load support ticket.");
  }

  const row =
    data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null;

  if (!row || row.found === false || row.ok === false) {
    return {
      ...deny("not_found", "Support ticket not found."),
      found: false as const,
    };
  }

  const baseItem =
    row.item && typeof row.item === "object"
      ? (row.item as Record<string, unknown>)
      : {};

  // Optional identity enrichment — never invent fields when RPC missing/fails.
  let identity: Record<string, unknown> = {};
  try {
    const identityRes = await supabase.rpc("get_platform_support_ticket_identity", {
      p_id: id,
    });
    const identityRow =
      !identityRes.error &&
      identityRes.data &&
      typeof identityRes.data === "object" &&
      !Array.isArray(identityRes.data)
        ? (identityRes.data as Record<string, unknown>)
        : null;
    if (identityRow?.ok === true && identityRow.found === true) {
      const proven = parseProvenSupportIdentity(identityRow);
      identity = {
        customer_id: proven.customer_id,
        product_label: isInventedSupportProductLabel(proven.product_label)
          ? null
          : proven.product_label,
        avatar_url: proven.avatar_url,
        organization_name: proven.organization_name,
      };
    }
  } catch {
    identity = {};
  }

  return {
    ok: true,
    live: true,
    found: true,
    source: "app_portal_support_requests",
    privacy_note:
      typeof row.privacy_note === "string"
        ? row.privacy_note
        : "Platform Support detail read of APP ticket SoT.",
    item: { ...baseItem, ...identity },
    timeline: Array.isArray(row.timeline) ? row.timeline : [],
    timeline_page:
      row.timeline_page && typeof row.timeline_page === "object" && !Array.isArray(row.timeline_page)
        ? (row.timeline_page as Record<string, unknown>)
        : null,
  };
}

export async function getPlatformSupportTicketTimelinePage(
  supabase: RpcClient,
  input: {
    id: string;
    before?: string | null;
    beforeId?: string | null;
    limit?: number;
  },
): Promise<
  | {
      ok: true;
      live: true;
      found: true;
      timeline: unknown[];
      page: Record<string, unknown> | null;
    }
  | PlatformSupportTicketsReadDenied
  | (PlatformSupportTicketsReadDenied & { found: false })
> {
  if (!canInvokePlatformSupportTicketsReadRpc()) {
    return denyInactivePlatformSupportTicketsRead();
  }
  if (!input.id || !/^[0-9a-f-]{36}$/i.test(input.id)) {
    return {
      ...deny("not_found", "Support ticket not found."),
      found: false as const,
    };
  }

  const { data, error } = await supabase.rpc(
    "get_platform_app_portal_support_request_timeline",
    {
      p_id: input.id,
      p_before: input.before ?? null,
      p_before_id: input.beforeId ?? null,
      p_limit: input.limit ?? 100,
    },
  );

  if (error) {
    const message = error.message ?? "";
    if (isAccessDeniedMessage(message)) {
      return deny("forbidden", "Forbidden");
    }
    if (isMissingRpcMessage(message)) {
      return deny("rpc_unavailable", "Support ticket timeline RPC is unavailable.");
    }
    return deny("unknown", "Unable to load support ticket timeline.");
  }

  const row =
    data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null;

  if (!row || row.found === false || row.ok === false) {
    return {
      ...deny("not_found", "Support ticket not found."),
      found: false as const,
    };
  }

  return {
    ok: true,
    live: true,
    found: true,
    timeline: Array.isArray(row.timeline) ? row.timeline : [],
    page:
      row.page && typeof row.page === "object" && !Array.isArray(row.page)
        ? (row.page as Record<string, unknown>)
        : null,
  };
}

export async function getPlatformSupportTicketCounts(
  supabase: RpcClient,
  params: { assignedSupportOwnerId?: string | null } = {},
): Promise<PlatformSupportTicketsCountsOk | PlatformSupportTicketsReadDenied> {
  if (!canInvokePlatformSupportTicketsReadRpc()) {
    return denyInactivePlatformSupportTicketsRead();
  }

  const assignedOwner =
    params.assignedSupportOwnerId &&
    /^[0-9a-f-]{36}$/i.test(params.assignedSupportOwnerId)
      ? params.assignedSupportOwnerId
      : null;

  // Prefer Mine-scoped Core counts when available; fall back to global zero-arg.
  let data: unknown = null;
  let error: { message?: string } | null = null;
  if (assignedOwner) {
    const scoped = await supabase.rpc("get_platform_app_portal_support_request_counts", {
      p_assigned_support_owner_id: assignedOwner,
    });
    data = scoped.data;
    error = scoped.error;
    if (
      error &&
      /p_assigned_support_owner_id|could not find the function|pgrst202|42883|function.*does not exist/i.test(
        error.message ?? "",
      )
    ) {
      const fallback = await supabase.rpc("get_platform_app_portal_support_request_counts");
      data = fallback.data;
      error = fallback.error;
    }
  } else {
    const global = await supabase.rpc("get_platform_app_portal_support_request_counts");
    data = global.data;
    error = global.error;
  }

  if (error) {
    const message = error.message ?? "";
    if (isMissingRpcMessage(message)) {
      return deny("rpc_unavailable", "Support ticket read RPC is unavailable.");
    }
    if (/support request counts unavailable/i.test(message)) {
      return deny("rpc_unavailable", "Support ticket counts are unavailable.");
    }
    if (isAccessDeniedMessage(message)) {
      return deny("forbidden", "Forbidden");
    }
    return deny("unknown", "Unable to load support ticket counts.");
  }

  const row =
    data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null;
  if (!row || row.ok !== true) {
    return deny("unknown", "Unable to load support ticket counts.");
  }

  const counts =
    row.counts && typeof row.counts === "object"
      ? (row.counts as Record<string, unknown>)
      : {};

  const total = asProvenCount(counts.total);
  const open = asProvenCount(counts.open);
  const waiting = asProvenCount(counts.waiting);
  const resolved = asProvenCount(counts.resolved_or_closed);
  if (total === null || open === null || waiting === null || resolved === null) {
    return deny("unknown", "Unable to load support ticket counts.");
  }

  return {
    ok: true,
    live: true,
    source: "app_portal_support_requests",
    privacy_note:
      typeof row.privacy_note === "string"
        ? row.privacy_note
        : "Counts are APP ticket SoT only.",
    counts: {
      total,
      open,
      waiting,
      resolved_or_closed: resolved,
      waiting_for_aipify: asProvenCount(counts.waiting_for_aipify),
      needs_attention: asProvenCount(counts.needs_attention),
      critical: asProvenCount(counts.critical),
      in_progress: asProvenCount(counts.in_progress),
    },
  };
}

/** Map adapter denial to HTTP status for thin API routes. */
export function httpStatusForSupportTicketsReadDenial(
  code: PlatformSupportTicketsReadDenialCode,
): number {
  switch (code) {
    case "unauthorized":
      return 401;
    case "forbidden":
      return 403;
    case "not_found":
      return 404;
    case "invalid_argument":
      return 400;
    case "feature_gate_off":
    case "rpc_not_applied":
    case "ui_not_wired":
    case "rpc_unavailable":
      return 503;
    default:
      return 500;
  }
}
