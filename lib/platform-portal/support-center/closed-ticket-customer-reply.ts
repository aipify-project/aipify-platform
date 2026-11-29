/**
 * Customer-visible replies are blocked on closed/archived cases until an
 * explicit reopen. Core must enforce this; this helper is the API/UI contract.
 * Internal notes are out of scope here and must never notify the customer.
 */

export const CUSTOMER_REPLY_BLOCKED_STATUSES = ["closed", "archived"] as const;

export type CustomerReplyClosedDenial = {
  ok: false;
  error: "case_closed";
  requiresReopen: true;
};

export function isCustomerReplyBlockedStatus(status: string | null | undefined): boolean {
  const value = (status ?? "").trim().toLowerCase();
  return (CUSTOMER_REPLY_BLOCKED_STATUSES as readonly string[]).includes(value);
}

export function assertCustomerReplyAllowed(
  status: string | null | undefined,
): { ok: true } | CustomerReplyClosedDenial {
  if (isCustomerReplyBlockedStatus(status)) {
    return { ok: false, error: "case_closed", requiresReopen: true };
  }
  return { ok: true };
}
