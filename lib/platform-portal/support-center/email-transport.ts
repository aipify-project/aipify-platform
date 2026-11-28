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

export const SUPPORT_EMAIL_PROVIDER_REQUIREMENTS = {
  provider: "existing_core_transactional_transport",
  fromName: SUPPORT_EMAIL_SENDER_IDENTITY.fromName,
  fromDomain: SUPPORT_EMAIL_SENDER_IDENTITY.fromDomain,
  requiredEnvKeys: [
    "SUPPORT_EMAIL_TRANSPORT_ENABLED",
    "SUPPORT_EMAIL_DELIVERY_LIVE",
    /** Present when YES — values never logged or committed. */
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

  if (!SUPPORT_EMAIL_TRANSPORT_ENABLED || !SUPPORT_EMAIL_DELIVERY_LIVE) {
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

  // Live path intentionally not implemented until YES + provider config.
  return {
    ok: false,
    deliveryStatus: "blocked_unconfigured",
    emailStatus: "not_sent",
    providerMessageId: null,
    guestReplyPath: null,
    guestTokenRecord: null,
    reason: "Live send path gated — provider adapter not activated.",
  };
}
