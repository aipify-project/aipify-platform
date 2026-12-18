/**
 * Staging-only seller invitation email transport (YES_SP_SELLER_INVITE_EMAIL_TRANSPORT_STAGING).
 * Reuses Resend HTTP contract used by Email Studio / bounded tests — no parallel mailer.
 * Compile-time mass send stays false. Production send stays closed.
 */

import { createHash } from "node:crypto";
import { AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT } from "@/lib/communication/activation/resend-preflight";
import {
  getSalesPartnerEmailTemplate,
  renderSalesPartnerSystemEmail,
} from "@/lib/sales-partner-commercial-product/email-templates";
import { resolveSellerInviteGreeting } from "@/lib/sales-partner-commercial-product/email-i18n";
import type { SalesPartnerWhiteLabelBranding } from "@/lib/sales-partner-commercial-product/white-label";

/** Historical owner-approved Staging inbox (Email Studio / Support evidence). */
export const SALES_PARTNER_INVITE_STAGING_ALLOWED_RECIPIENT =
  "svein@bedriftsystem.no" as const;

/** Additional owner-controlled Staging inbox available on this workstation Mail.app. */
export const SALES_PARTNER_INVITE_STAGING_ALLOWED_RECIPIENTS = [
  SALES_PARTNER_INVITE_STAGING_ALLOWED_RECIPIENT,
  "svein@aipify.ai",
] as const;

const RESEND_EMAILS_URL = "https://api.resend.com/emails";
const MAX_ERROR_LENGTH = 300;

export function isSalesPartnerInviteStagingTransportArmed(): boolean {
  const core = (process.env.AIPIFY_CORE_ENV ?? "").toLowerCase();
  if (core !== "staging") return false;
  if (process.env.AIPIFY_STAGING_MERCHANT_GATES !== "1") return false;
  if (process.env.SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED !== "true") return false;
  if (process.env.SALES_PARTNER_INVITE_EMAIL_TRANSPORT_STAGING !== "true") return false;
  return true;
}

export function resolveSalesPartnerInviteStagingAllowedRecipient(): string {
  const fromEnv = process.env.SALES_PARTNER_INVITE_STAGING_ALLOWED_RECIPIENT?.trim().toLowerCase();
  if (fromEnv && fromEnv.includes("@")) return fromEnv;
  return SALES_PARTNER_INVITE_STAGING_ALLOWED_RECIPIENT;
}

export function listSalesPartnerInviteStagingAllowedRecipients(): string[] {
  const primary = resolveSalesPartnerInviteStagingAllowedRecipient().toLowerCase();
  const set = new Set<string>([
    ...SALES_PARTNER_INVITE_STAGING_ALLOWED_RECIPIENTS.map((e) => e.toLowerCase()),
    primary,
  ]);
  return [...set];
}

export function isSalesPartnerInviteStagingRecipientAllowed(email: string): boolean {
  const needle = email.trim().toLowerCase();
  return listSalesPartnerInviteStagingAllowedRecipients().includes(needle);
}

function sanitizeError(raw: string, apiKey: string): string {
  let out = raw.replaceAll(apiKey, "[redacted]").replace(/\bre_[A-Za-z0-9_]{8,}\b/g, "[redacted]");
  out = out.replace(/\s+/g, " ").trim();
  return out.length > MAX_ERROR_LENGTH ? `${out.slice(0, MAX_ERROR_LENGTH)}…` : out;
}

export type SellerInviteStagingSendResult =
  | {
      ok: true;
      delivered: true;
      providerId: string;
      acceptedAtIso: string;
      to: string;
      subject: string;
      idempotencyKey: string;
      acceptUrl: string;
    }
  | {
      ok: false;
      delivered: false;
      reason:
        | "transport_not_armed"
        | "recipient_not_allowlisted"
        | "template_missing"
        | "render_failed"
        | "resend_api_key_missing"
        | "send_failed"
        | "invalid_token"
        | "company_identity_missing";
      error?: string;
    };

/**
 * Send one partner_invited email via Resend when Staging transport YES gates are armed.
 * Raw token is only embedded in the accept URL — never logged.
 */
export async function sendSalesPartnerSellerInviteStagingEmail(input: {
  to: string;
  locale: string;
  branding: SalesPartnerWhiteLabelBranding;
  rawToken: string;
  invitationId: string;
  appOrigin: string;
  personalMessage?: string;
  recipientName?: string;
}): Promise<SellerInviteStagingSendResult> {
  if (!isSalesPartnerInviteStagingTransportArmed()) {
    return { ok: false, delivered: false, reason: "transport_not_armed" };
  }
  const to = input.to.trim().toLowerCase();
  if (!isSalesPartnerInviteStagingRecipientAllowed(to)) {
    return { ok: false, delivered: false, reason: "recipient_not_allowlisted" };
  }
  const rawToken = input.rawToken.trim();
  if (rawToken.length < 16) {
    return { ok: false, delivered: false, reason: "invalid_token" };
  }

  const template = getSalesPartnerEmailTemplate("partner_invited");
  if (!template) {
    return { ok: false, delivered: false, reason: "template_missing" };
  }

  const company =
    input.branding.companyName?.trim() ||
    input.branding.programName?.trim() ||
    "";
  if (!company) {
    return { ok: false, delivered: false, reason: "company_identity_missing" };
  }
  const acceptUrl = `${input.appOrigin.replace(/\/$/, "")}/app/sales-partner/invite/accept?token=${encodeURIComponent(rawToken)}`;

  const rendered = renderSalesPartnerSystemEmail({
    templateKey: "partner_invited",
    locale: input.locale,
    branding: {
      ...input.branding,
      companyName: company,
      senderDisplayName:
        input.branding.senderDisplayName?.trim() || company,
      replyToEmail: input.branding.replyToEmail || "partners@aipify.ai",
    },
    variables: {
      company,
      company_name: company,
      seller_name: input.branding.programName || company,
      personal_message: input.personalMessage?.trim() || "",
      first_name: input.recipientName?.trim().split(/\s+/)[0] || "",
      greeting: resolveSellerInviteGreeting(
        input.locale,
        input.recipientName?.trim().split(/\s+/)[0] || "",
      ),
    },
    ctaHref: acceptUrl,
  });
  if (!rendered.ok) {
    return { ok: false, delivered: false, reason: "render_failed", error: rendered.reason };
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, delivered: false, reason: "resend_api_key_missing" };
  }

  const idempotencyKey = createHash("sha256")
    .update(
      [
        "sp_seller_invite_staging_v1",
        input.invitationId,
        to,
        createHash("sha256").update(rawToken).digest("hex"),
      ].join("|"),
    )
    .digest("hex")
    .slice(0, 32);

  const res = await fetch(RESEND_EMAILS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      from: AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
      to: [to],
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.plainText,
      reply_to: input.branding.replyToEmail || "partners@aipify.ai",
    }),
  });

  const bodyText = await res.text();
  if (!res.ok) {
    return {
      ok: false,
      delivered: false,
      reason: "send_failed",
      error: sanitizeError(bodyText || `http_${res.status}`, apiKey),
    };
  }

  let providerId = "";
  try {
    const parsed = JSON.parse(bodyText) as { id?: string };
    providerId = typeof parsed.id === "string" ? parsed.id : "";
  } catch {
    providerId = "";
  }
  if (!providerId) {
    return {
      ok: false,
      delivered: false,
      reason: "send_failed",
      error: "provider_id_missing",
    };
  }

  return {
    ok: true,
    delivered: true,
    providerId,
    acceptedAtIso: new Date().toISOString(),
    to,
    subject: rendered.subject,
    idempotencyKey,
    acceptUrl,
  };
}
