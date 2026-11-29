/**
 * Customer portal reply → Platform Support needs-attention notify.
 * Presence only. Email stays off. Internal notes never notify.
 * Core SQL candidate must call this path; this module is the fail-closed contract.
 */

export const SUPPORT_INBOUND_ADMIN_NOTIFY_EVENT = "support_customer_reply" as const;
export const SUPPORT_INBOUND_ADMIN_EMAIL_ALLOWED = false as const;

export type SupportInboundAdminNotifyDecision =
  | { notify: true; event: typeof SUPPORT_INBOUND_ADMIN_NOTIFY_EVENT; email: false }
  | { notify: false; reason: "internal_note" | "closed_case" | "empty_body" };

export function decideSupportInboundAdminNotify(input: {
  visibility: "customer_visible" | "internal_note" | string;
  ticketStatus: string | null | undefined;
  body: string | null | undefined;
}): SupportInboundAdminNotifyDecision {
  if (input.visibility !== "customer_visible") {
    return { notify: false, reason: "internal_note" };
  }
  const status = (input.ticketStatus ?? "").trim().toLowerCase();
  if (status === "closed" || status === "archived") {
    return { notify: false, reason: "closed_case" };
  }
  if (!input.body || !input.body.trim()) {
    return { notify: false, reason: "empty_body" };
  }
  return { notify: true, event: SUPPORT_INBOUND_ADMIN_NOTIFY_EVENT, email: false };
}
