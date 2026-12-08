/**
 * Support inbound email association contract.
 * Distinct from secure web guest reply page.
 * Reuses existing Resend webhook verification patterns (CSP inbound) — no new provider.
 * Fail-closed until owner activates Support inbound on the shared webhook.
 */

export const SUPPORT_INBOUND_EMAIL_ENABLED = (() => {
  const value = process.env.SUPPORT_INBOUND_EMAIL_ENABLED?.trim().toLowerCase();
  return value === "1" || value === "true" || value === "yes";
})();

/** Shared Resend/Svix secret — same family as existing inbound; never log values. */
export function isSupportInboundWebhookConfigured(): boolean {
  return Boolean(
    process.env.RESEND_WEBHOOK_SECRET?.trim() ||
      process.env.SUPPORT_EMAIL_INBOUND_SECRET?.trim(),
  );
}

export const SUPPORT_INBOUND_EMAIL_BLOCKERS = [
  "SUPPORT_INBOUND_EMAIL_ENABLED remains false until Staging association PASS",
  "Reuse existing RESEND_WEBHOOK_SECRET (Svix) — do not invent a parallel provider",
  "Correlate Reply-To / conversation token to ticket_id — never trust From alone",
  "Reject autoreply / bounce / list precedence (loop prevention)",
  "Idempotent event id — duplicate provider events must not create duplicate messages",
  "Secure web guest reply page ≠ inbound email PASS",
  "Separate owner YES required for inbound enablement after outbound Staging PASS",
] as const;

export type SupportInboundDisposition =
  | "attach_to_ticket"
  | "transport_event_only"
  | "quarantine_manual_review"
  | "ignore_duplicate"
  | "disabled";

export function decideSupportInboundDisposition(input: {
  inboundEnabled: boolean;
  signatureOk: boolean;
  ticketCorrelationFound: boolean;
  nonHuman: boolean;
  duplicateEvent: boolean;
}): SupportInboundDisposition {
  if (!input.inboundEnabled) return "disabled";
  if (input.duplicateEvent) return "ignore_duplicate";
  if (!input.signatureOk || !input.ticketCorrelationFound) return "quarantine_manual_review";
  if (input.nonHuman) return "transport_event_only";
  return "attach_to_ticket";
}

export function getSupportInboundGateState() {
  return {
    enabled: SUPPORT_INBOUND_EMAIL_ENABLED,
    webhookConfigured: isSupportInboundWebhookConfigured(),
    blockers: SUPPORT_INBOUND_EMAIL_BLOCKERS,
    note: "Inbound association stays disabled until exact owner YES after outbound Staging PASS.",
  } as const;
}
