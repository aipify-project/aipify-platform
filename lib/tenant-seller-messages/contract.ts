/**
 * Tenant-commercial direct messages — Core contract.
 * Separate plane from CSP/Aipify Growth. Never reuse csp_partner_messages.
 * Upload/send stay fail-closed until SQL YES applies schema + RPCs.
 */

export const TENANT_SELLER_MESSAGES_PLANE = "tenant_commercial" as const;
export const TENANT_SELLER_MESSAGES_SQL_PATH =
  "docs/sql-candidates/20261129_tenant_commercial_direct_messages_v8.sql" as const;

/** SHA256 of TENANT_SELLER_MESSAGES_SQL_PATH — regenerate after any byte change. */
export const TENANT_SELLER_MESSAGES_SQL_SHA256 =
  "875e35a41a9cf85d98e5ba804beb6d3135a6fa9685d7c7c599c1b29290c83dd3" as const;

export const TENANT_SELLER_MESSAGES_V9_SQL_PATH =
  "docs/sql-candidates/20261129_tenant_commercial_direct_messages_v9_license_actor_bind.sql" as const;

export const TENANT_SELLER_MESSAGES_V9_SQL_SHA256 =
  "8f10ea0a7edd875b237332bb7b3f96110486f7be25b510b83545d8d5ad292747" as const;

/** Production writer — YES_TENANT_SELLER_MESSAGES_CORE_APPLIED after V8+V9 postflight. */
export const TENANT_SELLER_MESSAGES_CORE_APPLIED = true as const;

export const TENANT_SELLER_MESSAGE_RPCS = [
  "tcm_send_program_message",
  "tcm_list_program_messages",
  "tcm_mark_program_message_read",
  "tcm_set_program_message_folder",
  "tcm_restore_program_message_folder",
  "tcm_program_message_unread_count",
] as const;

export const TENANT_SELLER_MESSAGE_FOLDERS = [
  "inbox",
  "sent",
  "archive",
  "trash",
] as const;

export type TenantSellerMessageFolder = (typeof TENANT_SELLER_MESSAGE_FOLDERS)[number];

export function parseTenantSellerMessageFolder(raw: unknown): TenantSellerMessageFolder | null {
  if (typeof raw !== "string") return null;
  return (TENANT_SELLER_MESSAGE_FOLDERS as readonly string[]).includes(raw)
    ? (raw as TenantSellerMessageFolder)
    : null;
}

export function isTenantSellerMessagesCoreApplied(): boolean {
  return Boolean(TENANT_SELLER_MESSAGES_CORE_APPLIED);
}

/** Delivery lifecycle: recorded is not delivered. */
export const TENANT_SELLER_DELIVERY_STATES = [
  "recorded",
  "delivered",
  "read",
  "unknown",
] as const;

export function parseTenantSellerDeliveryState(
  raw: unknown,
): (typeof TENANT_SELLER_DELIVERY_STATES)[number] {
  if (typeof raw !== "string") return "unknown";
  const v = raw.trim().toLowerCase();
  return (TENANT_SELLER_DELIVERY_STATES as readonly string[]).includes(v)
    ? (v as (typeof TENANT_SELLER_DELIVERY_STATES)[number])
    : "unknown";
}

export function isTenantSellerDelivered(
  state: (typeof TENANT_SELLER_DELIVERY_STATES)[number],
): boolean {
  return state === "delivered" || state === "read";
}
