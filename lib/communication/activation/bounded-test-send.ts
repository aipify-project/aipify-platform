/**
 * Bounded test email — never bulk, never without exact owner YES + recipient.
 * Provider send uses the same Resend HTTP contract as Core CSP/auth lifecycle mail.
 */

import {
  AIPIFY_EMAIL_SALEPARTNER_TRACK_URL,
  AIPIFY_EMAIL_WORDMARK_URL,
  renderAipifySystemEmailFooter,
  marketingEmailFooterEligibility,
} from "@/lib/aipify-product-attribution/email-system-footer";
import { AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT } from "./resend-preflight";
import { gateSharedSystemEmailTransport } from "./transport-allowlist";
import { evaluateMarketingFooterPolicy } from "./marketing-footer-policy";
import {
  SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
  SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
} from "@/lib/communication/shared-system-email-events";

/**
 * Flip only while an exact YES_V22_BOUNDED_TEST_SEND:<recipient> window is open.
 * Must return to false after the single authorized send.
 */
export const BOUNDED_TEST_SEND_ACTIVATED = false as const;

/** Empty until owner supplies exact approved address in YES token — never invent. */
export const BOUNDED_TEST_APPROVED_RECIPIENT: string | null = null;

const RESEND_EMAILS_URL = "https://api.resend.com/emails";
const MAX_ERROR_LENGTH = 300;

/** Approved header logo (owned Aipify host) — Light Enterprise email design. */
export const BOUNDED_TEST_EMAIL_LOGO_URL =
  "https://aipify.ai/website-kompis/design-v1/brand/aipify-logo-light.png" as const;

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
      recruitHref: string;
      wordmarkUrl: string;
      deliveryAllowed: boolean;
      note: "prepared_for_bounded_executor";
    }
  | {
      ok: false;
      reason:
        | "bounded_test_not_activated"
        | "recipient_not_configured"
        | "recipient_mismatch"
        | "transport_gate_blocked"
        | "invalid_recipient"
        | "provider_send_disarmed"
        | "owner_token_mismatch"
        | "resend_api_key_not_configured"
        | "send_failed"
        | "bulk_forbidden";
      gateReason?: string;
      error?: string;
    };

export type BoundedTestSendResult =
  | {
      ok: true;
      providerId: string;
      acceptedAtIso: string;
      from: typeof AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT;
      to: string;
      subject: string;
      locale: "no";
      recruitHref: string;
      idempotencyKey: string;
    }
  | BoundedTestSendPreparation & { ok: false };

export type ResendEmailStatusSnapshot = {
  id: string;
  lastEvent: string | null;
  createdAt: string | null;
  to: string[] | null;
  from: string | null;
  subject: string | null;
};

function isValidTestRecipient(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || trimmed.length > 254) return false;
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(trimmed);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeError(raw: string, apiKey: string): string {
  let out = raw.replaceAll(apiKey, "[redacted]").replace(/\bre_[A-Za-z0-9_]{8,}\b/g, "[redacted]");
  out = out.replace(/\s+/g, " ").trim();
  return out.length > MAX_ERROR_LENGTH ? `${out.slice(0, MAX_ERROR_LENGTH)}…` : out;
}

function expectedOwnerToken(recipient: string): string {
  return `YES_V22_BOUNDED_TEST_SEND:${recipient.trim().toLowerCase()}`;
}

/**
 * Runtime one-shot arm for a single process (never leave compile-time flags open).
 * Requires exact owner token + optional provider arm env for the executor process only.
 */
export function isBoundedTestRuntimeArmed(recipient: string): boolean {
  const approved = recipient.trim().toLowerCase();
  if (!isValidTestRecipient(approved)) return false;
  if (
    BOUNDED_TEST_SEND_ACTIVATED &&
    BOUNDED_TEST_APPROVED_RECIPIENT?.trim().toLowerCase() === approved
  ) {
    return true;
  }
  const token = process.env.AIPIFY_BOUNDED_TEST_OWNER_TOKEN?.trim();
  return token === expectedOwnerToken(approved);
}

export function isBoundedProviderSendRuntimeArmed(): boolean {
  if (process.env.AIPIFY_BOUNDED_TEST_PROVIDER_ARM === "1") return true;
  // Compile-time flag is `as const`; cast for the rare window when it is flipped true.
  return Boolean(SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED as boolean);
}

/**
 * Prepare a single Norwegian test message with approved logo + marketing footer CTA.
 * Never calls Resend by itself.
 */
export function prepareBoundedSystemEmailTest(input: {
  locale: string;
  /** Must equal the configured / token-approved recipient when activated. */
  requestedRecipient: string;
  includeRecruitmentCta: boolean;
  /** When true, require provider-send arm for deliveryAllowed. */
  requireProviderArm?: boolean;
}): BoundedTestSendPreparation {
  const requested = input.requestedRecipient.trim().toLowerCase();
  if (!isValidTestRecipient(requested)) {
    return { ok: false, reason: "invalid_recipient" };
  }
  if (!isBoundedTestRuntimeArmed(requested)) {
    if (!BOUNDED_TEST_SEND_ACTIVATED) {
      return { ok: false, reason: "bounded_test_not_activated" };
    }
    if (!BOUNDED_TEST_APPROVED_RECIPIENT) {
      return { ok: false, reason: "recipient_not_configured" };
    }
    return { ok: false, reason: "recipient_mismatch" };
  }
  if (
    BOUNDED_TEST_APPROVED_RECIPIENT &&
    BOUNDED_TEST_APPROVED_RECIPIENT.trim().toLowerCase() !== requested &&
    process.env.AIPIFY_BOUNDED_TEST_OWNER_TOKEN?.trim() !== expectedOwnerToken(requested)
  ) {
    return { ok: false, reason: "recipient_mismatch" };
  }

  const gate = gateSharedSystemEmailTransport({
    event: "support_public_reply",
    recipientCount: 1,
  });
  if (!gate.ok || !SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED) {
    return {
      ok: false,
      reason: "transport_gate_blocked",
      gateReason: gate.ok ? "transport_master_off" : gate.reason,
    };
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
    wordmarkUrl: AIPIFY_EMAIL_WORDMARK_URL,
  });

  const locale = input.locale.trim().toLowerCase() === "no" ? "no" : input.locale;
  const subject =
    locale === "no"
      ? "Aipify kommunikasjonstest (avgrenset)"
      : "Aipify communication test (bounded)";
  const title =
    locale === "no" ? "Avgrenset systemtest" : "Bounded system test";
  const greeting =
    locale === "no" ? "Hei," : "Hello,";
  const body =
    locale === "no"
      ? "Dette er én autorisert Aipify system-e-posttest. Ikke et masseutsendelse. Rekrutterings-CTA i bunnen er aktivert kun for denne godkjente mottakeren."
      : "This is one authorized Aipify system email test. Not a bulk send. The recruitment CTA in the footer is enabled only for this approved recipient.";

  const html = `<!DOCTYPE html>
<html lang="${escapeHtml(locale)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#F7F6F3;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1F2937;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#F7F6F3;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;background:#FFFFFF;border-radius:12px;border:1px solid #e2e8f0;">
        <tr><td style="padding:32px 32px 8px;text-align:left;">
          <img src="${escapeHtml(BOUNDED_TEST_EMAIL_LOGO_URL)}" alt="Aipify" width="140" height="36" style="display:block;border:0;height:36px;width:auto;" />
        </td></tr>
        <tr><td style="padding:16px 32px 8px;">
          <h1 style="margin:0;font-size:20px;line-height:1.35;font-weight:700;color:#0f172a;">${escapeHtml(title)}</h1>
        </td></tr>
        <tr><td style="padding:8px 32px 8px;">
          <p style="margin:0;font-size:15px;line-height:1.6;color:#334155;">${escapeHtml(greeting)}</p>
        </td></tr>
        <tr><td style="padding:4px 32px 24px;">
          <p style="margin:0;font-size:15px;line-height:1.7;color:#334155;">${escapeHtml(body)}</p>
        </td></tr>
        <tr><td style="padding:0 16px 24px;">
          ${footer.html}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const plainText = [
    title,
    "",
    greeting,
    body,
    footer.plainText,
    `Track: ${AIPIFY_EMAIL_SALEPARTNER_TRACK_URL}`,
  ].join("\n");

  const providerArmed = isBoundedProviderSendRuntimeArmed();
  if (input.requireProviderArm && !providerArmed) {
    return { ok: false, reason: "provider_send_disarmed" };
  }

  return {
    ok: true,
    from: AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
    to: requested,
    subject,
    html,
    plainText,
    locale,
    event: "support_public_reply",
    recruitHref: footer.recruitHref ?? AIPIFY_EMAIL_SALEPARTNER_TRACK_URL,
    wordmarkUrl: footer.wordmarkUrl,
    deliveryAllowed: providerArmed,
    note: "prepared_for_bounded_executor",
  };
}

/**
 * Send exactly one bounded test via Resend. Fail-closed without key / token / arm.
 * Never fan-out. Never logs the API key.
 */
export async function executeBoundedSystemEmailTestSend(input: {
  ownerToken: string;
  to: string;
  locale?: "no";
}): Promise<BoundedTestSendResult> {
  const to = input.to.trim().toLowerCase();
  if (!isValidTestRecipient(to)) {
    return { ok: false, reason: "invalid_recipient" };
  }
  if (input.ownerToken.trim() !== expectedOwnerToken(to)) {
    return { ok: false, reason: "owner_token_mismatch" };
  }

  // Bind runtime env for this process so prepare/execute share the same arm window.
  process.env.AIPIFY_BOUNDED_TEST_OWNER_TOKEN = input.ownerToken.trim();
  process.env.AIPIFY_BOUNDED_TEST_PROVIDER_ARM = "1";

  const prepared = prepareBoundedSystemEmailTest({
    locale: input.locale ?? "no",
    requestedRecipient: to,
    includeRecruitmentCta: true,
    requireProviderArm: true,
  });
  if (!prepared.ok) return prepared;

  if (!prepared.recruitHref.includes("/r/email-salepartner")) {
    return { ok: false, reason: "send_failed", error: "recruit_track_missing" };
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, reason: "resend_api_key_not_configured" };
  }

  const idempotencyKey = `bounded-test-v22:${to}:no:once`;

  try {
    const res = await fetch(RESEND_EMAILS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: prepared.from,
        to: [prepared.to],
        subject: prepared.subject,
        html: prepared.html,
        text: prepared.plainText,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return {
        ok: false,
        reason: "send_failed",
        error: sanitizeError(body || `resend_http_${res.status}`, apiKey),
      };
    }

    const json = (await res.json().catch(() => null)) as { id?: unknown } | null;
    const providerId = typeof json?.id === "string" && json.id ? json.id : "";
    if (!providerId) {
      return { ok: false, reason: "send_failed", error: "resend_accepted_without_id" };
    }

    return {
      ok: true,
      providerId,
      acceptedAtIso: new Date().toISOString(),
      from: prepared.from,
      to: prepared.to,
      subject: prepared.subject,
      locale: "no",
      recruitHref: prepared.recruitHref,
      idempotencyKey,
    };
  } catch (error) {
    return {
      ok: false,
      reason: "send_failed",
      error: sanitizeError(error instanceof Error ? error.message : "send_failed", apiKey),
    };
  } finally {
    // Close runtime gate for this process immediately after the attempt.
    delete process.env.AIPIFY_BOUNDED_TEST_OWNER_TOKEN;
    delete process.env.AIPIFY_BOUNDED_TEST_PROVIDER_ARM;
  }
}

/** Read Resend message status — never logs secrets. */
export async function fetchResendEmailStatus(providerId: string): Promise<
  | { ok: true; snapshot: ResendEmailStatusSnapshot }
  | { ok: false; error: string }
> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { ok: false, error: "resend_api_key_not_configured" };
  const id = providerId.trim();
  if (!id || id.includes("/") || id.includes("..")) {
    return { ok: false, error: "invalid_provider_id" };
  }

  try {
    const res = await fetch(`${RESEND_EMAILS_URL}/${encodeURIComponent(id)}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return { ok: false, error: sanitizeError(body || `resend_http_${res.status}`, apiKey) };
    }
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!json) return { ok: false, error: "resend_empty_status" };
    const toRaw = json.to;
    const to = Array.isArray(toRaw)
      ? toRaw.filter((v): v is string => typeof v === "string")
      : null;
    return {
      ok: true,
      snapshot: {
        id: typeof json.id === "string" ? json.id : id,
        lastEvent: typeof json.last_event === "string" ? json.last_event : null,
        createdAt: typeof json.created_at === "string" ? json.created_at : null,
        to,
        from: typeof json.from === "string" ? json.from : null,
        subject: typeof json.subject === "string" ? json.subject : null,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: sanitizeError(error instanceof Error ? error.message : "status_failed", apiKey),
    };
  }
}
