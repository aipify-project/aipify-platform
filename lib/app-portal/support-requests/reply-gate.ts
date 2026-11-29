/**
 * Customer support reply gate — closed/resolved/archived require reopen first.
 * Feature owner: CUSTOMER APP. Core remains authority for can_reopen / RPC.
 */

export const SUPPORT_REPLY_BLOCKED_STATUSES = [
  "closed",
  "resolved",
  "archived",
] as const;

export type SupportReplyBlockedStatus =
  (typeof SUPPORT_REPLY_BLOCKED_STATUSES)[number];

export function isSupportReplyBlockedStatus(
  status: string | null | undefined,
): boolean {
  if (!status) return true;
  return (SUPPORT_REPLY_BLOCKED_STATUSES as readonly string[]).includes(status);
}

/**
 * Prefer Core `is_historical` when present, but never block reply on `reopened`
 * (or other active statuses) after a successful reopen.
 */
export function canCustomerReplyOnSupportCase(input: {
  status: string | null | undefined;
  isHistorical?: boolean | null;
}): boolean {
  if (isSupportReplyBlockedStatus(input.status)) return false;
  if (input.status === "reopened") return true;
  if (input.isHistorical === true) return false;
  return true;
}
