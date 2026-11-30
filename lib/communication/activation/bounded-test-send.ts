/**
 * Bounded test email — never bulk, never without exact owner YES + recipient.
 */

import { renderAipifySystemEmailFooter, marketingEmailFooterEligibility } from "@/lib/aipify-product-attribution/email-system-footer";
import { AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT } from "./resend-preflight";
import { gateSharedSystemEmailTransport } from "./transport-allowlist";
import { evaluateMarketingFooterPolicy } from "./marketing-footer-policy";

/** Flip only after exact owner YES_V22_BOUNDED_TEST_SEND:<recipient>. */
export const BOUNDED_TEST_SEND_ACTIVATED = false as const;

/** Empty until owner supplies exact approved address in YES token — never invent. */
export const BOUNDED_TEST_APPROVED_RECIPIENT: string | null = null;

export type BoundedTestSendPreparation =
  | {
      ok: true;
      from: typeof AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT;
      to: string;
      subject: string;
      html: string;
      plainText: string;
      locale: string;
      event: "support_public_reply";
      deliveryAllowed: false;
      note: "prepared_only_transport_still_requires_master_and_yes";
    }
  | {
      ok: false;
      reason:
        | "bounded_test_not_activated"
        | "recipient_not_configured"
        | "recipient_mismatch"
        | "transport_gate_blocked"
        | "invalid_recipient";
      gateReason?: string;
    };

function isValidTestRecipient(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || trimmed.length > 254) return false;
  // Simple RFC-inspired check — no display names.
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(trimmed);
}

/**
 * Prepare a single test message. Never calls Resend.
 * Owner YES must set BOUNDED_TEST_SEND_ACTIVATED and BOUNDED_TEST_APPROVED_RECIPIENT in a follow-up PR.
 */
export function prepareBoundedSystemEmailTest(input: {
  locale: string;
  /** Must equal the configured approved recipient when activated. */
  requestedRecipient: string;
  includeRecruitmentCta: boolean;
}): BoundedTestSendPreparation {
  if (!BOUNDED_TEST_SEND_ACTIVATED) {
    return { ok: false, reason: "bounded_test_not_activated" };
  }
  if (!BOUNDED_TEST_APPROVED_RECIPIENT) {
    return { ok: false, reason: "recipient_not_configured" };
  }
  const requested = input.requestedRecipient.trim().toLowerCase();
  const approved = BOUNDED_TEST_APPROVED_RECIPIENT.trim().toLowerCase();
  if (!isValidTestRecipient(requested) || !isValidTestRecipient(approved)) {
    return { ok: false, reason: "invalid_recipient" };
  }
  if (requested !== approved) {
    return { ok: false, reason: "recipient_mismatch" };
  }

  const gate = gateSharedSystemEmailTransport({
    event: "support_public_reply",
    recipientCount: 1,
  });
  if (!gate.ok) {
    return { ok: false, reason: "transport_gate_blocked", gateReason: gate.reason };
  }

  const policy = evaluateMarketingFooterPolicy({
    recipientMarketingPermission: input.includeRecruitmentCta,
    transactionalRequired: !input.includeRecruitmentCta,
  });

  const footer = renderAipifySystemEmailFooter({
    locale: input.locale,
    eligibility: marketingEmailFooterEligibility(policy.allowed),
    module: "system_email",
    contentKey: "bounded_test",
  });

  const subject = "Aipify communication test (bounded)";
  const bodyHtml =
    `<p style="font-family:system-ui,sans-serif;font-size:15px;color:#0f172a;">` +
    `This is a bounded Aipify system email test. Not a bulk send.</p>`;
  const html = `<!DOCTYPE html><html><body>${bodyHtml}${footer.html}</body></html>`;
  const plainText = `This is a bounded Aipify system email test. Not a bulk send.\n${footer.plainText}`;

  return {
    ok: true,
    from: AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
    to: approved,
    subject,
    html,
    plainText,
    locale: input.locale,
    event: "support_public_reply",
    deliveryAllowed: false,
    note: "prepared_only_transport_still_requires_master_and_yes",
  };
}
