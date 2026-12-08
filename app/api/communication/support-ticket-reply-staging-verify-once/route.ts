/**
 * Staging Preview one-shot: Platform ticket-reply email path via real
 * sendSupportTransactionalEmail (NOT bounded transport / prepareBoundedSystemEmailTest).
 *
 * Window: SUPPORT_TICKET_REPLY_STAGING_VERIFY_HTTP=true (delete after one send).
 * Requires SUPPORT_EMAIL_* feature gates ON. SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED must stay false.
 * Inbound must stay disabled. Do not reuse bounded idempotency key.
 */
import { NextResponse } from "next/server";
import {
  AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
  isResendApiKeyConfigured,
} from "@/lib/communication/activation/resend-preflight";
import {
  SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
  SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
  prepareSharedSystemEmailEvent,
} from "@/lib/communication/shared-system-email-events";
import { enqueueSystemEmailOutbox } from "@/lib/communication/system-email-outbox";
import {
  AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
  AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED,
} from "@/lib/communication/aipify-newsletter";
import { sendSupportTransactionalEmail } from "@/lib/platform-portal/support-center/email-transport";
import { SUPPORT_EMAIL_SENDER_IDENTITY } from "@/lib/platform-portal/support-center/email-notify-contract";
import { SUPPORT_INBOUND_EMAIL_ENABLED } from "@/lib/platform-portal/support-center/inbound-email-contract";

export const runtime = "nodejs";
export const maxDuration = 60;

const TO = "svein@bedriftsystem.no";
const OWNER_TOKEN = `YES_SUPPORT_TICKET_REPLY_STAGING_VERIFY:${TO}`;
const IDEMPOTENCY_KEY = "support-ticket-reply-staging-verify-1";
const EVENT = "support_public_reply" as const;

function featureGatesOn(): boolean {
  const transport =
    process.env.SUPPORT_EMAIL_TRANSPORT_ENABLED?.trim().toLowerCase() === "true";
  const delivery =
    process.env.SUPPORT_EMAIL_DELIVERY_LIVE?.trim().toLowerCase() === "true";
  return transport && delivery;
}

function httpWindowOpen(): boolean {
  return process.env.SUPPORT_TICKET_REPLY_STAGING_VERIFY_HTTP?.trim().toLowerCase() === "true";
}

function isPreviewRuntime(): boolean {
  return process.env.VERCEL_ENV === "preview";
}

type Body = {
  confirm?: unknown;
  ownerToken?: unknown;
  to?: unknown;
  idempotencyKey?: unknown;
  ticketId?: unknown;
  ticketNumber?: unknown;
  messageId?: unknown;
  locale?: unknown;
  replyBody?: unknown;
};

export async function POST(request: Request) {
  if (!httpWindowOpen()) {
    return NextResponse.json({ ok: false, reason: "http_window_closed" }, { status: 403 });
  }
  if (!isPreviewRuntime()) {
    return NextResponse.json({ ok: false, reason: "preview_only" }, { status: 403 });
  }
  if (!featureGatesOn()) {
    return NextResponse.json({ ok: false, reason: "support_feature_gates_off" }, { status: 403 });
  }
  if (!SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED) {
    return NextResponse.json({ ok: false, reason: "transport_master_off" }, { status: 403 });
  }
  if (AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED || AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED) {
    return NextResponse.json({ ok: false, reason: "newsletter_must_stay_off" }, { status: 403 });
  }
  if (SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED !== false) {
    return NextResponse.json(
      { ok: false, reason: "compile_time_provider_send_unexpectedly_armed" },
      { status: 500 },
    );
  }
  if (SUPPORT_INBOUND_EMAIL_ENABLED) {
    return NextResponse.json({ ok: false, reason: "inbound_must_stay_disabled" }, { status: 500 });
  }
  if (!isResendApiKeyConfigured()) {
    return NextResponse.json({ ok: false, reason: "resend_api_key_not_configured" }, { status: 503 });
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ ok: false, reason: "invalid_json" }, { status: 400 });
  }

  const confirm = typeof body.confirm === "string" ? body.confirm.trim() : "";
  const ownerToken = typeof body.ownerToken === "string" ? body.ownerToken.trim() : "";
  const to = typeof body.to === "string" ? body.to.trim().toLowerCase() : "";
  const idempotencyKey =
    typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : "";
  const ticketId = typeof body.ticketId === "string" ? body.ticketId.trim() : "";
  const ticketNumber =
    typeof body.ticketNumber === "string" ? body.ticketNumber.trim() : "";
  const messageId = typeof body.messageId === "string" ? body.messageId.trim() : "";
  const locale = typeof body.locale === "string" ? body.locale.trim() : "en";
  const replyBody =
    typeof body.replyBody === "string" && body.replyBody.trim().length >= 10
      ? body.replyBody.trim()
      : "Aipify Support has posted a public reply on your ticket. This Staging verify proves the Platform ticket-reply path.";

  if (confirm !== "SEND_ONE") {
    return NextResponse.json({ ok: false, reason: "confirm_required" }, { status: 400 });
  }
  if (to !== TO) {
    return NextResponse.json({ ok: false, reason: "recipient_not_allowlisted" }, { status: 403 });
  }
  if (ownerToken !== OWNER_TOKEN) {
    return NextResponse.json({ ok: false, reason: "owner_token_mismatch" }, { status: 403 });
  }
  if (idempotencyKey !== IDEMPOTENCY_KEY) {
    return NextResponse.json({ ok: false, reason: "idempotency_mismatch" }, { status: 403 });
  }
  if (!/^[0-9a-f-]{36}$/i.test(ticketId) || !/^[0-9a-f-]{36}$/i.test(messageId)) {
    return NextResponse.json({ ok: false, reason: "ticket_or_message_invalid" }, { status: 400 });
  }
  if (!ticketNumber || ticketNumber.length > 64) {
    return NextResponse.json({ ok: false, reason: "ticket_number_invalid" }, { status: 400 });
  }
  // Refuse bounded-transport idempotency reuse
  if (idempotencyKey === "support-public-reply-staging-bounded-1") {
    return NextResponse.json({ ok: false, reason: "bounded_key_forbidden" }, { status: 403 });
  }

  // Unrelated shared outbox must stay held while global provider arm is false.
  const probeDraft = prepareSharedSystemEmailEvent({
    event: EVENT,
    locale: "no",
    tenantBrandKey: "aipify_platform_support",
    recipientRef: "ticket:staging-ticket-reply-outbox-probe",
    correlationId: "support-ticket-reply-staging-outbox-probe",
  });
  const held = enqueueSystemEmailOutbox(probeDraft);
  if (held.state !== "held" || held.deliveryAllowed !== false) {
    return NextResponse.json(
      { ok: false, reason: `unexpected_outbox_state_${held.state}` },
      { status: 500 },
    );
  }

  const first = await sendSupportTransactionalEmail({
    templateKey: "public-reply-to-customer",
    ticketId,
    ticketNumber,
    recipientEmail: TO,
    recipientName: null,
    bodyText: replyBody,
    locale: locale === "no" || locale === "en" ? locale : "en",
    idempotencyKey,
    includeGuestReplyToken: true,
  });

  // Duplicate prevention: same idempotency key must not invent a second provider send.
  const replay = await sendSupportTransactionalEmail({
    templateKey: "public-reply-to-customer",
    ticketId,
    ticketNumber,
    recipientEmail: TO,
    recipientName: null,
    bodyText: replyBody,
    locale: locale === "no" || locale === "en" ? locale : "en",
    idempotencyKey,
    includeGuestReplyToken: true,
  });

  const duplicateSafe =
    first.ok &&
    replay.ok &&
    Boolean(first.providerMessageId) &&
    first.providerMessageId === replay.providerMessageId;

  return NextResponse.json({
    ok: first.ok,
    pathClass: "platform_ticket_reply_transport_not_bounded",
    emailStatus: first.emailStatus,
    deliveryStatus: first.deliveryStatus,
    providerMessageId: first.providerMessageId,
    reason: first.reason,
    guestReplyPath: first.guestReplyPath,
    guestTokenRecord: first.guestTokenRecord
      ? {
          tokenHash: first.guestTokenRecord.tokenHash,
          ticketId: first.guestTokenRecord.ticketId,
          recipientEmailNormalized: first.guestTokenRecord.recipientEmailNormalized,
          expiresAtIso: first.guestTokenRecord.expiresAtIso,
        }
      : null,
    identity: {
      from: AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
      fromDomain: SUPPORT_EMAIL_SENDER_IDENTITY.fromDomain,
      legalEntity: SUPPORT_EMAIL_SENDER_IDENTITY.legalEntity,
      templateKey: "public-reply-to-customer",
      locale,
      ticketNumber,
      messageId,
      subjectExpected: `Aipify Support — update on ${ticketNumber}`,
    },
    safety: {
      sharedProviderSendArmed: SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
      inboundEnabled: SUPPORT_INBOUND_EMAIL_ENABLED,
      unrelatedOutboxState: held.state,
      unrelatedOutboxDeliveryAllowed: held.deliveryAllowed,
      duplicateSafe,
      replayProviderMessageId: replay.providerMessageId,
    },
  });
}
