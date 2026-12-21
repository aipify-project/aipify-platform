/**
 * Support customer-reply email — reuses the existing Aipify Resend / shared
 * system-email infrastructure (Email Studio / V22 transport). No parallel
 * provider account, API key, or domain. Feature gates stay fail-closed until
 * exact owner YES. Never invents provider success. Internal notes never call this.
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
import {
  AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
  isResendApiKeyConfigured,
} from "@/lib/communication/activation/resend-preflight";
import { gateSharedSystemEmailTransport } from "@/lib/communication/activation/transport-allowlist";
import {
  SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
  SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
  prepareSharedSystemEmailEvent,
} from "@/lib/communication/shared-system-email-events";
import { enqueueSystemEmailOutbox } from "@/lib/communication/system-email-outbox";
import {
  buildSupportEmailSubject,
  fillSupportEmailCopy,
  getSupportEmailCopy,
  resolveSupportEmailCopyLocale,
} from "./email-copy";

export type SupportEmailDeliveryStatus =
  | "not_sent"
  | "blocked_gate_off"
  | "blocked_unconfigured"
  | "held"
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
  /** Recipient locale for customer-facing copy. Missing copy fails closed. */
  locale?: string | null;
};

export type SupportEmailSendResult = {
  ok: boolean;
  deliveryStatus: SupportEmailDeliveryStatus;
  emailStatus: "not_sent" | "queued" | "sent" | "failed" | "held";
  providerMessageId: string | null;
  guestReplyPath: string | null;
  guestTokenRecord: SupportGuestReplyTokenRecord | null;
  reason: string;
  /** Shared outbox state when durable intent was created. */
  outboxState?: string | null;
};

const RESEND_EMAILS_URL = "https://api.resend.com/emails";

/** Template → shared system event (allowlisted). */
function sharedEventForTemplate(
  templateKey: SupportEmailTemplateKey,
): "support_public_reply" | "support_new_request" | "support_customer_reply" {
  switch (templateKey) {
    case "case-created-to-customer":
    case "new-case-to-support":
      return "support_new_request";
    case "new-customer-reply-to-support":
      return "support_customer_reply";
    default:
      return "support_public_reply";
  }
}

export const SUPPORT_EMAIL_PROVIDER_REQUIREMENTS = {
  provider: "resend",
  reuseExisting: true as const,
  fromIdentity: AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
  fromDomain: SUPPORT_EMAIL_SENDER_IDENTITY.fromDomain,
  requiredEnvKeys: [
    "SUPPORT_EMAIL_TRANSPORT_ENABLED",
    "SUPPORT_EMAIL_DELIVERY_LIVE",
    /** Existing shared Resend key — never invent a parallel Support-only key. */
    "RESEND_API_KEY",
  ],
  sharedGates: {
    transportAllowed: SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
    providerSendArmed: SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
    allowlistedEvent: "support_public_reply",
  },
  forbidden: [
    "mailto:support@",
    "new_resend_account",
    "parallel_support_api_key",
    "auto_link_guest_by_email",
  ],
  rateLimitNote: "Per-ticket and per-recipient limits required before LIVE.",
} as const;

/**
 * Support delivery arm — derived from Support feature gates + shared Resend.
 * Independent of SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED so unrelated outbox stays held.
 */
export function isSupportEmailDeliveryArmed(): boolean {
  return (
    SUPPORT_EMAIL_TRANSPORT_ENABLED &&
    SUPPORT_EMAIL_DELIVERY_LIVE &&
    SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED &&
    isResendApiKeyConfigured()
  );
}

export function getSupportEmailTransportGateState() {
  return {
    transportEnabled: SUPPORT_EMAIL_TRANSPORT_ENABLED,
    deliveryLive: SUPPORT_EMAIL_DELIVERY_LIVE,
    templates: SUPPORT_EMAIL_TEMPLATE_KEYS,
    sender: SUPPORT_EMAIL_SENDER_IDENTITY,
    provider: SUPPORT_EMAIL_PROVIDER_REQUIREMENTS,
    resendConfigured: isResendApiKeyConfigured(),
    sharedTransportAllowed: SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
    sharedProviderArmed: SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
    supportDeliveryArmed: isSupportEmailDeliveryArmed(),
    note: "Support ticket-reply send uses Support feature gates; global SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED stays false so unrelated outbox cannot drain.",
  } as const;
}

/**
 * Derived readiness — not a separately writable invent-your-own flag.
 * True only when Support feature gates, shared allowlist gate, and RESEND_API_KEY align.
 */
export function isSupportEmailSendConfigured(): boolean {
  return (
    SUPPORT_EMAIL_TRANSPORT_ENABLED &&
    SUPPORT_EMAIL_DELIVERY_LIVE &&
    SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED &&
    isResendApiKeyConfigured()
  );
}

function resolveSharedResendApiKey(): string | null {
  const key = process.env.RESEND_API_KEY?.trim();
  return key || null;
}

function escapeSupportEmailHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildSupportEmailHtml(input: {
  subject: string;
  bodyText: string;
  ticketNumber: string;
  guestReplyPath: string | null;
  guestReplyLink: string;
  ticketFooter: string;
}): string {
  const safeBody = escapeSupportEmailHtml(input.bodyText).replace(/\n/g, "<br/>");
  const reply =
    input.guestReplyPath != null
      ? `<p><a href="https://aipify.ai${input.guestReplyPath}">${escapeSupportEmailHtml(input.guestReplyLink)}</a></p>`
      : "";
  return `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#111">
<p>${safeBody}</p>
${reply}
<p style="color:#666;font-size:12px">${escapeSupportEmailHtml(input.ticketFooter)}</p>
</body></html>`;
}

/**
 * Prepare/send support mail via shared Resend identity.
 * With Support feature gates false this always returns blocked / not_sent.
 * When gates open but shared provider send is disarmed, durable outbox is held.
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
      outboxState: null,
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
        "SUPPORT_EMAIL_TRANSPORT_ENABLED and SUPPORT_EMAIL_DELIVERY_LIVE are false — inbox remains source of truth; shared Resend identity is ready when activated.",
      outboxState: null,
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
      outboxState: null,
    };
  }

  const event = sharedEventForTemplate(request.templateKey);
  const sharedGate = gateSharedSystemEmailTransport({
    event,
    recipientCount: 1,
  });
  if (!sharedGate.ok) {
    return {
      ok: false,
      deliveryStatus: "blocked_gate_off",
      emailStatus: "not_sent",
      providerMessageId: null,
      guestReplyPath,
      guestTokenRecord,
      reason: `shared_transport:${sharedGate.reason}`,
      outboxState: null,
    };
  }

  const apiKey = resolveSharedResendApiKey();
  if (!apiKey) {
    return {
      ok: false,
      deliveryStatus: "blocked_unconfigured",
      emailStatus: "not_sent",
      providerMessageId: null,
      guestReplyPath,
      guestTokenRecord,
      reason:
        "RESEND_API_KEY missing on process — reuse existing shared Resend infrastructure (no new Support key).",
      outboxState: null,
    };
  }

  const locale = resolveSupportEmailCopyLocale(
    request.locale && request.locale.trim() ? request.locale : "en",
  );
  const copy = locale ? getSupportEmailCopy(locale) : null;
  const subject = locale
    ? buildSupportEmailSubject(request.templateKey, request.ticketNumber, locale)
    : null;
  if (!locale || !copy || !subject) {
    return {
      ok: false,
      deliveryStatus: "failed",
      emailStatus: "failed",
      providerMessageId: null,
      guestReplyPath,
      guestTokenRecord,
      reason: "missing_locale_copy",
      outboxState: null,
    };
  }
  const draft = prepareSharedSystemEmailEvent({
    event,
    locale,
    tenantBrandKey: "aipify_platform_support",
    recipientRef: `ticket:${request.ticketId}`,
    correlationId: request.idempotencyKey.slice(0, 200),
  });
  const outbox = enqueueSystemEmailOutbox(draft);

  // Support feature gates are the Support delivery arm for ticket-reply email.
  // Do NOT require SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED — opening that global arm
  // would imply releasing unrelated shared outbox events. Support sends only when
  // SUPPORT_EMAIL_* gates (already verified above) + shared allowlist + Resend are ready.
  // Outbox may still report "held" for the global arm; that must not block Support.
  if (outbox.state === "suppressed") {
    return {
      ok: false,
      deliveryStatus: "blocked_gate_off",
      emailStatus: "not_sent",
      providerMessageId: null,
      guestReplyPath,
      guestTokenRecord,
      reason: `outbox_suppressed:${outbox.gateReason ?? outbox.holdReason ?? "blocked"}`,
      outboxState: outbox.state,
    };
  }

  const bodyText =
    (request.bodyText && request.bodyText.trim()) ||
    fillSupportEmailCopy(copy.defaultUpdateBody, { ticket: request.ticketNumber });
  const html = buildSupportEmailHtml({
    subject,
    bodyText,
    ticketNumber: request.ticketNumber,
    guestReplyPath,
    guestReplyLink: copy.guestReplyLink,
    ticketFooter: fillSupportEmailCopy(copy.ticketFooter, {
      ticket: request.ticketNumber,
      legalEntity: SUPPORT_EMAIL_SENDER_IDENTITY.legalEntity,
    }),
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
        from: `${SUPPORT_EMAIL_SENDER_IDENTITY.fromName} <partners@${SUPPORT_EMAIL_SENDER_IDENTITY.fromDomain}>`,
        to: [email],
        subject,
        html,
        text: bodyText,
        // Secure guest replies stay on the guest portal link; Reply-To stays Support.
        reply_to: `support@${SUPPORT_EMAIL_SENDER_IDENTITY.fromDomain}`,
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
        outboxState: outbox.state,
      };
    }

    return {
      ok: true,
      deliveryStatus: "sent",
      emailStatus: "sent",
      providerMessageId: payload.id,
      guestReplyPath,
      guestTokenRecord,
      reason: "provider_accepted_shared_resend",
      outboxState: "sent",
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
      outboxState: outbox.state,
    };
  }
}
