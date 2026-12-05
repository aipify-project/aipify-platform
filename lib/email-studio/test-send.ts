/**
 * Email Studio controlled test-send workflow — fail-closed until exact YES.
 * Reuses existing Core outbox ownership; never mass-sends.
 */

import { gateEmailStudioTestSend } from "./gates";
import { previewEmailStudioDraft } from "./preview";
import type { EmailStudioDraft } from "./types";
import type { SalesPartnerWhiteLabelBranding } from "@/lib/sales-partner-commercial-product/white-label";
import { SALES_PARTNER_EMAIL_STAGING_TEST_PLAN } from "@/lib/sales-partner-commercial-product/email-outbox-contract";

export type EmailStudioTestSendRequest = {
  draft: EmailStudioDraft;
  branding?: SalesPartnerWhiteLabelBranding | null;
  recipient?: string | null;
  environment?: "staging" | "production";
};

export type EmailStudioTestSendResult =
  | {
      ok: true;
      prepared: true;
      sent: false;
      recipient: string;
      subject: string;
      footerLocked: boolean;
      plan: typeof SALES_PARTNER_EMAIL_STAGING_TEST_PLAN;
      note: "awaiting_exact_owner_yes_execution";
    }
  | {
      ok: false;
      reason:
        | "test_send_closed"
        | "transport_closed"
        | "invalid_recipient"
        | "preview_failed"
        | "footer_unlocked";
      message?: string;
    };

function isValidRecipient(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || trimmed.length > 254) return false;
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(trimmed);
}

/**
 * Prepares a controlled test-send package. Does not call provider or outbox.
 * Execution requires separate exact YES with recipient/env/From/Reply-To/attempt limit.
 */
export function prepareEmailStudioTestSend(
  input: EmailStudioTestSendRequest,
): EmailStudioTestSendResult {
  const gate = gateEmailStudioTestSend();
  if (!gate.allowed) {
    return {
      ok: false,
      reason: gate.reason === "transport_closed" ? "transport_closed" : "test_send_closed",
    };
  }

  const recipient = String(input.recipient ?? "").trim();
  if (!isValidRecipient(recipient)) {
    return { ok: false, reason: "invalid_recipient" };
  }

  const preview = previewEmailStudioDraft({
    draft: input.draft,
    branding: input.branding ?? null,
  });
  if (!preview.ok) {
    return { ok: false, reason: "preview_failed", message: preview.reason };
  }
  if (!preview.footerLocked) {
    return { ok: false, reason: "footer_unlocked" };
  }

  return {
    ok: true,
    prepared: true,
    sent: false,
    recipient,
    subject: preview.subject,
    footerLocked: true,
    plan: SALES_PARTNER_EMAIL_STAGING_TEST_PLAN,
    note: "awaiting_exact_owner_yes_execution",
  };
}
