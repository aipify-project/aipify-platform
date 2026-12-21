import { NextResponse } from "next/server";
import { fetchResendEmailStatus } from "@/lib/communication/activation/bounded-test-send";
import { createClient } from "@/lib/supabase/server";
import {
  nextInviteDeliveryStatusAfterSend,
  persistSalesPartnerInviteDelivery,
} from "@/lib/sales-partner-commercial-product/seller-invite-delivery-persist";
import {
  isSalesPartnerInviteProductionRecipientAllowed,
  isSalesPartnerInviteProductionTransportArmed,
  sendSalesPartnerSellerInviteProductionEmail,
} from "@/lib/sales-partner-commercial-product/seller-invite-production-transport";
import { defaultSalesPartnerWhiteLabel } from "@/lib/sales-partner-commercial-product/white-label";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Bounded Production one-shot seller invite email send.
 * Default 403 until YES_SP_SELLER_INVITE_EMAIL_TRANSPORT_PRODUCTION and env gates.
 * Never arms Staging gates. Never arms Agent 3 mass provider.
 * Invitation row must already exist. Never returns the raw token.
 */
type Body = {
  ownerToken?: unknown;
  confirm?: unknown;
  to?: unknown;
  invitationId?: unknown;
  rawToken?: unknown;
  locale?: unknown;
  companyName?: unknown;
  programName?: unknown;
  personalMessage?: unknown;
};

export async function POST(request: Request) {
  if (!isSalesPartnerInviteProductionTransportArmed()) {
    return NextResponse.json({ ok: false, reason: "transport_not_armed" }, { status: 403 });
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ ok: false, reason: "invalid_json" }, { status: 400 });
  }

  const to = typeof body.to === "string" ? body.to.trim().toLowerCase() : "";
  const ownerToken = typeof body.ownerToken === "string" ? body.ownerToken.trim() : "";
  const confirm = typeof body.confirm === "string" ? body.confirm.trim() : "";
  const invitationId = typeof body.invitationId === "string" ? body.invitationId.trim() : "";
  const rawToken = typeof body.rawToken === "string" ? body.rawToken.trim() : "";
  const locale = typeof body.locale === "string" ? body.locale.trim() : "";
  const companyName =
    typeof body.companyName === "string" && body.companyName.trim()
      ? body.companyName.trim().slice(0, 120)
      : "";
  const programName =
    typeof body.programName === "string" && body.programName.trim()
      ? body.programName.trim().slice(0, 120)
      : "Sales Partner";
  const personalMessage =
    typeof body.personalMessage === "string" ? body.personalMessage.trim().slice(0, 500) : "";

  if (confirm !== "SEND_ONE") {
    return NextResponse.json({ ok: false, reason: "confirm_required" }, { status: 400 });
  }
  if (!isSalesPartnerInviteProductionRecipientAllowed(to)) {
    return NextResponse.json({ ok: false, reason: "recipient_not_allowlisted" }, { status: 403 });
  }
  if (ownerToken !== `YES_SP_SELLER_INVITE_EMAIL_TRANSPORT_PRODUCTION:${to}`) {
    return NextResponse.json({ ok: false, reason: "owner_token_mismatch" }, { status: 403 });
  }
  if (!invitationId || invitationId.length < 8) {
    return NextResponse.json({ ok: false, reason: "invitation_id_required" }, { status: 400 });
  }
  if (!rawToken || rawToken.length < 16) {
    return NextResponse.json({ ok: false, reason: "invalid_token" }, { status: 400 });
  }
  if (!companyName) {
    return NextResponse.json({ ok: false, reason: "company_identity_missing" }, { status: 400 });
  }
  if (!locale) {
    return NextResponse.json({ ok: false, reason: "missing_locale_copy" }, { status: 400 });
  }

  const branding = defaultSalesPartnerWhiteLabel(companyName, programName);
  branding.defaultLocale = locale;
  branding.replyToEmail = "partners@aipify.ai";
  branding.senderDisplayName = companyName;

  const origin = new URL(request.url).origin;
  const send = await sendSalesPartnerSellerInviteProductionEmail({
    to,
    locale,
    branding,
    rawToken,
    invitationId,
    appOrigin: origin,
    personalMessage: personalMessage || undefined,
  });

  const supabase = await createClient();
  const persist = await persistSalesPartnerInviteDelivery(
    supabase as never,
    invitationId,
    nextInviteDeliveryStatusAfterSend(send.ok),
  );

  if (!send.ok) {
    return NextResponse.json(
      { ok: false, send, delivery_status: persist.deliveryStatus, delivery_persisted: persist.persisted },
      { status: 422 },
    );
  }

  await new Promise((r) => setTimeout(r, 2500));
  let status = await fetchResendEmailStatus(send.providerId);
  if (status.ok && (!status.snapshot.lastEvent || status.snapshot.lastEvent === "queued")) {
    await new Promise((r) => setTimeout(r, 4000));
    status = await fetchResendEmailStatus(send.providerId);
  }

  return NextResponse.json({
    ok: true,
    token: "SP_SELLER_INVITE_EMAIL_TRANSPORT_PRODUCTION_SEND_COMPLETE",
    send: {
      providerId: send.providerId,
      acceptedAtIso: send.acceptedAtIso,
      to: send.to,
      subject: send.subject,
      idempotencyKey: send.idempotencyKey,
      acceptPath: "/app/sales-partner/invite/accept",
      acceptUrlHasToken: send.acceptUrl.includes("token="),
    },
    resendStatus: status.ok
      ? {
          id: status.snapshot.id,
          lastEvent: status.snapshot.lastEvent,
          createdAt: status.snapshot.createdAt,
          to: status.snapshot.to,
          from: status.snapshot.from,
          subject: status.snapshot.subject,
        }
      : { error: status.error },
    inboxReceiptVerified: false,
    delivery_status: persist.persisted ? persist.deliveryStatus : "not_sent",
    delivery_persisted: persist.persisted,
    notice: persist.persisted
      ? "Confirm actual inbox receipt separately; Resend acceptance alone is insufficient."
      : "Provider accepted the message. Core delivery_status stays not_sent until the persist RPC is live. Confirm inbox receipt separately.",
  });
}
