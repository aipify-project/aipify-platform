/**
 * Email Studio controlled test-send executor — one attempt, exact owner YES only.
 * Compile-time EMAIL_STUDIO_TEST_SEND_ACTIVATED remains false.
 * Mass Sales Partner send gates remain false.
 */

import { createHash, randomUUID } from "node:crypto";
import {
  AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
} from "@/lib/communication/activation/resend-preflight";
import {
  SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
} from "@/lib/communication/shared-system-email-events";
import {
  getSalesPartnerEmailTemplate,
  renderSalesPartnerSystemEmail,
} from "@/lib/sales-partner-commercial-product/email-templates";
import {
  defaultSalesPartnerWhiteLabel,
  type SalesPartnerWhiteLabelBranding,
} from "@/lib/sales-partner-commercial-product/white-label";
import { resolveStudioCompanyDisplayName } from "./design";

export const EMAIL_STUDIO_TEST_SEND_YES = {
  environment: "staging" as const,
  recipient: "svein@bedriftsystem.no",
  templateKey: "partner_application_approved",
  locale: "no",
  from: AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
  replyTo: "partners@aipify.ai",
  attempts: 1,
} as const;

const RESEND_EMAILS_URL = "https://api.resend.com/emails";
const MAX_ERROR_LENGTH = 300;

function normalizeRecipient(value: string): string {
  return value.trim().toLowerCase();
}

export function buildEmailStudioTestSendOwnerToken(input?: {
  recipient?: string;
  templateKey?: string;
  locale?: string;
}): string {
  const recipient = normalizeRecipient(input?.recipient ?? EMAIL_STUDIO_TEST_SEND_YES.recipient);
  const template = (input?.templateKey ?? EMAIL_STUDIO_TEST_SEND_YES.templateKey).trim();
  const locale = (input?.locale ?? EMAIL_STUDIO_TEST_SEND_YES.locale).trim();
  return [
    "YES EMAIL_STUDIO_TEST_SEND STAGING",
    `recipient=${recipient}`,
    `template=${template}`,
    `locale=${locale}`,
    `from="${EMAIL_STUDIO_TEST_SEND_YES.from}"`,
    `reply_to=${EMAIL_STUDIO_TEST_SEND_YES.replyTo}`,
    "attempts=1",
  ].join(" ");
}

export function isEmailStudioTestSendRuntimeArmed(recipient: string): boolean {
  const approved = normalizeRecipient(recipient);
  if (approved !== EMAIL_STUDIO_TEST_SEND_YES.recipient) return false;
  const token = process.env.AIPIFY_EMAIL_STUDIO_TEST_SEND_OWNER_TOKEN?.trim();
  if (!token) return false;
  return token === buildEmailStudioTestSendOwnerToken({ recipient: approved });
}

function sanitizeError(raw: string, apiKey: string): string {
  let out = raw.replaceAll(apiKey, "[redacted]").replace(/\bre_[A-Za-z0-9_]{8,}\b/g, "[redacted]");
  out = out.replace(/\s+/g, " ").trim();
  return out.length > MAX_ERROR_LENGTH ? `${out.slice(0, MAX_ERROR_LENGTH)}…` : out;
}

export type EmailStudioTestSendExecution =
  | {
      ok: true;
      providerId: string;
      acceptedAtIso: string;
      recipient: string;
      templateKey: string;
      locale: string;
      from: string;
      replyTo: string;
      subject: string;
      idempotencyKey: string;
      attempt: 1;
      massSend: false;
    }
  | {
      ok: false;
      reason:
        | "owner_token_mismatch"
        | "recipient_mismatch"
        | "transport_master_off"
        | "template_missing"
        | "render_failed"
        | "resend_api_key_missing"
        | "send_failed"
        | "attempt_limit";
      error?: string;
    };

let attemptsUsed = 0;

/**
 * Execute exactly one controlled Staging test-send for Email Studio.
 * Does not flip mass-transport compile-time gates.
 */
export async function executeEmailStudioControlledTestSend(input?: {
  branding?: SalesPartnerWhiteLabelBranding | null;
  companyName?: string;
}): Promise<EmailStudioTestSendExecution> {
  const recipient = EMAIL_STUDIO_TEST_SEND_YES.recipient;
  if (!isEmailStudioTestSendRuntimeArmed(recipient)) {
    return { ok: false, reason: "owner_token_mismatch" };
  }
  if (!SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED) {
    return { ok: false, reason: "transport_master_off" };
  }
  if (attemptsUsed >= EMAIL_STUDIO_TEST_SEND_YES.attempts) {
    return { ok: false, reason: "attempt_limit" };
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, reason: "resend_api_key_missing" };
  }

  const template = getSalesPartnerEmailTemplate(EMAIL_STUDIO_TEST_SEND_YES.templateKey);
  if (!template) {
    return { ok: false, reason: "template_missing" };
  }

  const company = resolveStudioCompanyDisplayName(
    input?.branding?.companyName ?? input?.companyName,
    "Aipify",
  );
  const branding =
    input?.branding ??
    defaultSalesPartnerWhiteLabel(company, "Seller Program");

  const rendered = renderSalesPartnerSystemEmail({
    templateKey: EMAIL_STUDIO_TEST_SEND_YES.templateKey,
    locale: EMAIL_STUDIO_TEST_SEND_YES.locale,
    branding: {
      ...branding,
      companyName: company,
      senderDisplayName: resolveStudioCompanyDisplayName(
        branding.senderDisplayName || company,
        company,
      ),
      replyToEmail: EMAIL_STUDIO_TEST_SEND_YES.replyTo,
    },
    variables: {
      seller_name: "Alex",
      company_name: company,
      product_name: "Model Profile",
    },
    ctaHref: "https://aipify.ai",
  });
  if (!rendered.ok) {
    return { ok: false, reason: "render_failed", error: rendered.reason };
  }

  const idempotencyKey = createHash("sha256")
    .update(
      [
        "email_studio_test_send",
        EMAIL_STUDIO_TEST_SEND_YES.templateKey,
        EMAIL_STUDIO_TEST_SEND_YES.locale,
        recipient,
        String(EMAIL_STUDIO_TEST_SEND_YES.attempts),
        randomUUID(),
      ].join("|"),
    )
    .digest("hex")
    .slice(0, 32);

  attemptsUsed += 1;

  try {
    const res = await fetch(RESEND_EMAILS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: EMAIL_STUDIO_TEST_SEND_YES.from,
        to: [recipient],
        reply_to: EMAIL_STUDIO_TEST_SEND_YES.replyTo,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.plainText,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok || !json.id) {
      return {
        ok: false,
        reason: "send_failed",
        error: sanitizeError(json.message ?? `http_${res.status}`, apiKey),
      };
    }
    return {
      ok: true,
      providerId: json.id,
      acceptedAtIso: new Date().toISOString(),
      recipient,
      templateKey: EMAIL_STUDIO_TEST_SEND_YES.templateKey,
      locale: EMAIL_STUDIO_TEST_SEND_YES.locale,
      from: EMAIL_STUDIO_TEST_SEND_YES.from,
      replyTo: EMAIL_STUDIO_TEST_SEND_YES.replyTo,
      subject: rendered.subject,
      idempotencyKey,
      attempt: 1,
      massSend: false,
    };
  } catch (error) {
    return {
      ok: false,
      reason: "send_failed",
      error: sanitizeError(error instanceof Error ? error.message : String(error), apiKey),
    };
  }
}

export function resetEmailStudioTestSendAttemptsForTests(): void {
  attemptsUsed = 0;
}
