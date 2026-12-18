/**
 * Customer portal / guest reply → Platform Support needs-attention notify.
 * Presence decision + optional Support admin email when feature gates are live.
 * Internal notes never notify. Never invents provider success.
 */

import { SUPPORT_EMAIL_DELIVERY_LIVE } from "./email-notify-contract";
import { SUPPORT_EMAIL_TRANSPORT_ENABLED } from "@/lib/support-intake/types";
import { parseConfiguredNotifyEmails } from "@/lib/growth-partner-signup/admin-notify-settings";

export const SUPPORT_INBOUND_ADMIN_NOTIFY_EVENT = "support_customer_reply" as const;

/** Email allowed only when Support delivery gates are armed. */
export function isSupportInboundAdminEmailAllowed(): boolean {
  return SUPPORT_EMAIL_TRANSPORT_ENABLED && SUPPORT_EMAIL_DELIVERY_LIVE;
}

/** @deprecated Prefer isSupportInboundAdminEmailAllowed() — kept for contract tests. */
export const SUPPORT_INBOUND_ADMIN_EMAIL_ALLOWED = false as const;

export type SupportInboundAdminNotifyDecision =
  | {
      notify: true;
      event: typeof SUPPORT_INBOUND_ADMIN_NOTIFY_EVENT;
      email: boolean;
    }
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
  return {
    notify: true,
    event: SUPPORT_INBOUND_ADMIN_NOTIFY_EVENT,
    email: isSupportInboundAdminEmailAllowed(),
  };
}

export function resolveSupportInboundAdminEmails(): string[] {
  return parseConfiguredNotifyEmails(
    process.env.CSP_ADMIN_NOTIFY_EMAILS ??
      process.env.GP_SELLER_ADMIN_NOTIFY_EMAILS ??
      process.env.SUPPORT_ADMIN_NOTIFY_EMAILS,
  );
}
