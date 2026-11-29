/**
 * Thin RPC client for tenant-commercial DMs.
 * Fail-closed until TENANT_SELLER_MESSAGES_CORE_APPLIED flips after SQL YES.
 */

import {
  isTenantSellerMessagesCoreApplied,
  parseTenantSellerMessageFolder,
  type TenantSellerMessageFolder,
} from "./contract";

export type TenantSellerMessagesCoreDenial =
  | "core_not_applied"
  | "unauthorized"
  | "forbidden"
  | "invalid_argument"
  | "rpc_error";

type RpcClient = {
  rpc: (fn: string, args?: Record<string, unknown>) => any;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export async function sendTenantSellerMessage(
  supabase: RpcClient,
  input: {
    programId: string;
    sellerUserId: string;
    direction: "admin_to_seller" | "seller_to_admin";
    body: string;
    subject?: string | null;
    idempotencyKey?: string | null;
  },
): Promise<
  | { ok: true; id: string; delivery_status: string; idempotent?: boolean }
  | { ok: false; error: TenantSellerMessagesCoreDenial | string }
> {
  if (!isTenantSellerMessagesCoreApplied()) {
    return { ok: false, error: "core_not_applied" };
  }
  const { data, error } = await supabase.rpc("tcm_send_program_message", {
    p_program_id: input.programId,
    p_seller_user_id: input.sellerUserId,
    p_direction: input.direction,
    p_body: input.body,
    p_subject: input.subject ?? null,
    p_idempotency_key: input.idempotencyKey ?? null,
  });
  if (error) return { ok: false, error: "rpc_error" };
  const row = asRecord(data);
  if (!row || row.found !== true) {
    return { ok: false, error: typeof row?.error === "string" ? row.error : "forbidden" };
  }
  return {
    ok: true,
    id: String(row.id ?? ""),
    delivery_status: typeof row.delivery_status === "string" ? row.delivery_status : "recorded",
    idempotent: row.idempotent === true,
  };
}

export async function listTenantSellerMessages(
  supabase: RpcClient,
  input: { programId: string; folder?: string; limit?: number },
): Promise<
  | { ok: true; folder: TenantSellerMessageFolder; messages: unknown[] }
  | { ok: false; error: TenantSellerMessagesCoreDenial | string }
> {
  if (!isTenantSellerMessagesCoreApplied()) {
    return { ok: false, error: "core_not_applied" };
  }
  const folder = parseTenantSellerMessageFolder(input.folder ?? "inbox") ?? "inbox";
  const { data, error } = await supabase.rpc("tcm_list_program_messages", {
    p_program_id: input.programId,
    p_folder: folder,
    p_limit: input.limit ?? 50,
  });
  if (error) return { ok: false, error: "rpc_error" };
  const row = asRecord(data);
  if (!row || row.found !== true) {
    return { ok: false, error: typeof row?.error === "string" ? row.error : "forbidden" };
  }
  return {
    ok: true,
    folder,
    messages: Array.isArray(row.messages) ? row.messages : [],
  };
}

export async function markTenantSellerMessageRead(
  supabase: RpcClient,
  messageId: string,
): Promise<{ ok: true; delivery_status: string } | { ok: false; error: TenantSellerMessagesCoreDenial | string }> {
  if (!isTenantSellerMessagesCoreApplied()) {
    return { ok: false, error: "core_not_applied" };
  }
  const { data, error } = await supabase.rpc("tcm_mark_program_message_read", {
    p_message_id: messageId,
  });
  if (error) return { ok: false, error: "rpc_error" };
  const row = asRecord(data);
  if (!row || row.found !== true) {
    return { ok: false, error: typeof row?.error === "string" ? row.error : "forbidden" };
  }
  return {
    ok: true,
    delivery_status: typeof row.delivery_status === "string" ? row.delivery_status : "unknown",
  };
}

export async function setTenantSellerMessageFolder(
  supabase: RpcClient,
  input: { messageIds: string[]; folder: string },
): Promise<{ ok: true; updated: number } | { ok: false; error: TenantSellerMessagesCoreDenial | string }> {
  if (!isTenantSellerMessagesCoreApplied()) {
    return { ok: false, error: "core_not_applied" };
  }
  const folder = parseTenantSellerMessageFolder(input.folder);
  if (!folder) return { ok: false, error: "invalid_folder" };
  const { data, error } = await supabase.rpc("tcm_set_program_message_folder", {
    p_message_ids: input.messageIds,
    p_folder: folder,
  });
  if (error) return { ok: false, error: "rpc_error" };
  const row = asRecord(data);
  if (!row || row.found !== true) {
    return { ok: false, error: typeof row?.error === "string" ? row.error : "forbidden" };
  }
  return { ok: true, updated: typeof row.updated === "number" ? row.updated : 0 };
}

export async function restoreTenantSellerMessageFolder(
  supabase: RpcClient,
  input: { messageIds: string[]; folder?: string },
): Promise<{ ok: true; updated: number } | { ok: false; error: TenantSellerMessagesCoreDenial | string }> {
  if (!isTenantSellerMessagesCoreApplied()) {
    return { ok: false, error: "core_not_applied" };
  }
  const folder = parseTenantSellerMessageFolder(input.folder ?? "inbox") ?? "inbox";
  const { data, error } = await supabase.rpc("tcm_restore_program_message_folder", {
    p_message_ids: input.messageIds,
    p_folder: folder,
  });
  if (error) return { ok: false, error: "rpc_error" };
  const row = asRecord(data);
  if (!row || row.found !== true) {
    return { ok: false, error: typeof row?.error === "string" ? row.error : "forbidden" };
  }
  return { ok: true, updated: typeof row.updated === "number" ? row.updated : 0 };
}

export async function unreadTenantSellerMessageCount(
  supabase: RpcClient,
  programId: string,
): Promise<{ ok: true; unread_count: number } | { ok: false; error: TenantSellerMessagesCoreDenial | string }> {
  if (!isTenantSellerMessagesCoreApplied()) {
    return { ok: false, error: "core_not_applied" };
  }
  const { data, error } = await supabase.rpc("tcm_program_message_unread_count", {
    p_program_id: programId,
  });
  if (error) return { ok: false, error: "rpc_error" };
  const row = asRecord(data);
  if (!row || row.found !== true) {
    return { ok: false, error: typeof row?.error === "string" ? row.error : "forbidden" };
  }
  if (typeof row.unread_count !== "number") {
    return { ok: false, error: "rpc_error" };
  }
  return { ok: true, unread_count: row.unread_count };
}
