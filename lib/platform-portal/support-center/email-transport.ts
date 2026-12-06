/**
 * Support email transport — fail-closed integration surface.
 * Gates stay false until exact owner YES. Never claims sent when not sent.
 * Do not reuse CSP/sales marketing sender for support case mail.
 */

import {
  SUPPORT_EMAIL_DELIVERY_LIVE,
  SUPPORT_EMAIL_SENDER_IDENTITY,
  SUPPORT_EMAIL_TEMPLATE_KEYS,
  type SupportEmailTemplateKey,
} from "./email-notify-contract";
import { SUPPORT_EMAIL_TRANSPORT_ENABLED } from "@/lib/support-intake/types";
import {
  buildSupportGuestReplyPath,
  createSupportGuestReplyToken,
  hashSupportGuestReplyToken,
  normalizeSupportRecipientEmail,
  type SupportGuestReplyTokenRecord,
} from "./guest-reply-token";

export type SupportEmailDeliveryStatus =
  | "not_sent"
  | "blocked_gate_off"
  | "blocked_unconfigured"
  | "queued"
  | "sent"
  | "failed";

export type SupportEmailSendRequest = {
  templateKey: SupportEmailTemplateKey;
  ticketId: string;
  ticketNumber: string;
  recipientEmail: string;
  /** Optional display name — never used for account linking. */
  recipientName?: string | null;
  /** Idempotency key required for any live send path. */
  idempotencyKey: string;
  /** Optional plain-text body override (public reply). */
  bodyText?: string | null;
  /** When true, prepare guest reply token binding (guest tickets only). */
  includeGuestReplyToken?: boolean;
  /** Expiry hours for guest token (default 72). */
  guestTokenTtlHours?: number;
};

export type SupportEmailSendResult = {
  ok: boolean;
  deliveryStatus: SupportEmailDeliveryStatus;
  emailStatus: "not_sent" | "queued" | "sent" | "failed";
  providerMessageId: string | null;
  guestReplyPath: string | null;
  guestTokenRecord: SupportGuestReplyTokenRecord | null;
  reason: string;
};

const RESEND_EMAILS_URL = "https://api.resend.com/emails";

export const SUPPORT_EMAIL_PROVIDER_REQUIREMENTS = {
  provider: "resend",
  fromName: SUPPORT_EMAIL_SENDER_IDENTITY.fromName,
  fromDomain: SUPPORT_EMAIL_SENDER_IDENTITY.fromDomain,
  requiredEnvKeys: [
    "SUPPORT_EMAIL_TRANSPORT_ENABLED",
    "SUPPORT_EMAIL_DELIVERY_LIVE",
    /** Dedicated support key preferred; never log values. */
    "SUPPORT_EMAIL_PROVIDER_API_KEY",
    "SUPPORT_EMAIL_FROM_ADDRESS",
  ],
  forbidden: [
    "mailto:support@",
    "mailto:partners@",
    "reuse_csp_sales_crm_sender",
    "auto_link_guest_by_email",
  ],
  rateLimitNote: "Per-ticket and per-recipient limits required before LIVE.",
} as const;

export function getSupportEmailTransportGateState() {
  return {
    transportEnabled: SUPPORT_EMAIL_TRANSPORT_ENABLED,
    deliveryLive: SUPPORT_EMAIL_DELIVERY_LIVE,
    templates: SUPPORT_EMAIL_TEMPLATE_KEYS,
    sender: SUPPORT_EMAIL_SENDER_IDENTITY,
    provider: SUPPORT_EMAIL_PROVIDER_REQUIREMENTS,
  } as const;
}

function resolveSupportFromAddress(): string | null {
  const configured = process.env.SUPPORT_EMAIL_FROM_ADDRESS?.trim();
  if (configured && configured.includes("@")) return configured;
  return null;
}

function resolveSupportProviderApiKey(): string | null {
  const dedicated = process.env.SUPPORT_EMAIL_PROVIDER_API_KEY?.trim();
  if (dedicated) return dedicated;
  // Fail closed: do not silently fall back to Email Studio / CSP Resend key.
  return null;
}

function buildSupportEmailSubject(templateKey: SupportEmailTemplateKey, ticketNumber: string): string {
  switch (templateKey) {
    case "public-reply-to-customer":
      return `Aipify Support — update on ${ticketNumber}`;
    case "case-created-to-customer":
      return `Aipify Support — we received ${ticketNumber}`;
    case "case-closed":
      return `Aipify Support — ${ticketNumber} closed`;
    case "case-reopened":
      return `Aipify Support — ${ticketNumber} reopened`;
    default:
      return `Aipify Support — ${ticketNumber}`;
  }
}

function buildSupportEmailHtml(input: {
  subject: string;
  bodyText: string;
  ticketNumber: string;
  guestReplyPath: string | null;
}): string {
  const safeBody = input.bodyText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br/>");
  const reply =
    input.guestReplyPath != null
      ? `<p><a href="https://aipify.ai${input.guestReplyPath}">Secure reply link</a></p>`
      : "";
  return `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#111">
<p>${safeBody}</p>
${reply}
<p style="color:#666;font-size:12px">Ticket ${input.ticketNumber} · ${SUPPORT_EMAIL_SENDER_IDENTITY.legalEntity}</p>
</body></html>`;
}

/**
 * Prepare/send support mail. With gates false this always returns blocked /
 * not_sent — never invents provider success.
 */
export async function sendSupportTransactionalEmail(
  request: SupportEmailSendRequest,
  now = new Date(),
): Promise<SupportEmailSendResult> {
  const email = normalizeSupportRecipientEmail(request.recipientEmail);
  if (!email) {
    return {
      ok: false,
      deliveryStatus: "failed",
      emailStatus: "failed",
      providerMessageId: null,
      guestReplyPath: null,
      guestTokenRecord: null,
      reason: "invalid_recipient",
    };
  }

  let guestReplyPath: string | null = null;
  let guestTokenRecord: SupportGuestReplyTokenRecord | null = null;
  if (request.includeGuestReplyToken) {
    const token = createSupportGuestReplyToken();
    const ttlHours = request.guestTokenTtlHours ?? 72;
    guestTokenRecord = {
      tokenHash: hashSupportGuestReplyToken(token),
      ticketId: request.ticketId,
      recipientEmailNormalized: email,
      createdAtIso: now.toISOString(),
      expiresAtIso: new Date(now.getTime() + ttlHours * 3_600_000).toISOString(),
    };
    guestReplyPath = buildSupportGuestReplyPath(token);
  }

  if (!SUPPORT_EMAIL_TRANSPORT_ENABLED || !SUPPORT_EMAIL_DELIVERY_LIVE) {
    return {
      ok: false,
      deliveryStatus: "blocked_gate_off",
      emailStatus: "not_sent",
      providerMessageId: null,
      guestReplyPath,
      guestTokenRecord,
      reason:
        "SUPPORT_EMAIL_TRANSPORT_ENABLED and SUPPORT_EMAIL_DELIVERY_LIVE are false — inbox remains source of truth.",
    };
  }

  const apiKey = resolveSupportProviderApiKey();
  const from = resolveSupportFromAddress();
  if (!apiKey || !from) {
    return {
      ok: false,
      deliveryStatus: "blocked_unconfigured",
      emailStatus: "not_sent",
      providerMessageId: null,
      guestReplyPath,
      guestTokenRecord,
      reason:
        "SUPPORT_EMAIL_PROVIDER_API_KEY and SUPPORT_EMAIL_FROM_ADDRESS required — dedicated support sender only.",
    };
  }

  if (!SUPPORT_EMAIL_TEMPLATE_KEYS.includes(request.templateKey)) {
    return {
      ok: false,
      deliveryStatus: "failed",
      emailStatus: "failed",
      providerMessageId: null,
      guestReplyPath,
      guestTokenRecord,
      reason: "unknown_template",
    };
  }

  const subject = buildSupportEmailSubject(request.templateKey, request.ticketNumber);
  const bodyText =
    (request.bodyText && request.bodyText.trim()) ||
    `Your Aipify Support ticket ${request.ticketNumber} has a new update. Sign in to view the full conversation.`;
  const html = buildSupportEmailHtml({
    subject,
    bodyText,
    ticketNumber: request.ticketNumber,
    guestReplyPath,
  });

  try {
    const res = await fetch(RESEND_EMAILS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": request.idempotencyKey.slice(0, 256),
      },
      body: JSON.stringify({
        from: `${SUPPORT_EMAIL_SENDER_IDENTITY.fromName} <${from}>`,
        to: [email],
        subject,
        html,
        text: bodyText,
      }),
    });

    const payload = (await res.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!res.ok || !payload?.id) {
      return {
        ok: false,
        deliveryStatus: "failed",
        emailStatus: "failed",
        providerMessageId: null,
        guestReplyPath,
        guestTokenRecord,
        reason: `provider_rejected:${res.status}`,
      };
    }

    return {
      ok: true,
      deliveryStatus: "sent",
      emailStatus: "sent",
      providerMessageId: payload.id,
      guestReplyPath,
      guestTokenRecord,
      reason: "provider_accepted",
    };
  } catch {
    return {
      ok: false,
      deliveryStatus: "failed",
      emailStatus: "failed",
      providerMessageId: null,
      guestReplyPath,
      guestTokenRecord,
      reason: "provider_network_error",
    };
  }
}
