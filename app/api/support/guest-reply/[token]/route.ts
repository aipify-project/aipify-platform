import { NextRequest, NextResponse } from "next/server";
import {
  SUPPORT_GUEST_REPLY_CORE_APPLIED,
  lookupSupportGuestReplySession,
  submitSupportGuestReply,
} from "@/lib/platform-portal/support-center/guest-reply-portal";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const NOINDEX = { ...NO_STORE, "X-Robots-Tag": "noindex, nofollow" } as const;

type Ctx = { params: Promise<{ token: string }> };

async function guestRpc() {
  if (!SUPPORT_GUEST_REPLY_CORE_APPLIED) return undefined;
  return createClient();
}

export async function GET(_request: NextRequest, context: Ctx) {
  const { token } = await context.params;
  const rpc = await guestRpc();
  const session = await lookupSupportGuestReplySession({ token, rpc });
  if (!session.ok) {
    const status =
      session.reason === "rate_limited" ? 429 : session.reason === "core_not_applied" ? 503 : 404;
    return NextResponse.json(
      { ok: false, reason: session.reason, channel: "secure_web_guest_reply" },
      { status, headers: NOINDEX },
    );
  }
  return NextResponse.json(
    {
      ok: true,
      ticketNumber: session.ticketNumber,
      expiresAtIso: session.expiresAtIso,
      localeHint: session.localeHint,
      channel: "secure_web_guest_reply",
      note: "Inbound email association is a separate path.",
    },
    { headers: NOINDEX },
  );
}

export async function POST(request: NextRequest, context: Ctx) {
  const { token } = await context.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const message = typeof body?.body === "string" ? body.body : "";
  const idempotencyKey =
    typeof body?.idempotencyKey === "string" ? body.idempotencyKey : null;

  const rpc = await guestRpc();
  // Resolve ticket identity before submit — Production submit RPC returns message id only.
  const session = await lookupSupportGuestReplySession({ token, rpc });
  const result = await submitSupportGuestReply({
    token,
    body: message,
    idempotencyKey,
    rpc,
  });
  if (!result.ok) {
    const status =
      result.reason === "validation"
        ? 400
        : result.reason === "rate_limited"
          ? 429
          : result.reason === "core_not_applied"
            ? 503
            : result.reason === "duplicate"
              ? 409
              : 404;
    return NextResponse.json(
      { ok: false, reason: result.reason, channel: "secure_web_guest_reply" },
      { status, headers: NOINDEX },
    );
  }

  let adminEmail: {
    attempted: boolean;
    recipientCount: number;
    emailStatus: string;
    deliveryStatus: string;
    reason: string;
  } | null = null;
  const ticketId =
    result.ticketId ?? (session.ok ? session.ticketId : null);
  const ticketNumber =
    result.ticketNumber ??
    (session.ok && session.ticketNumber !== "—" ? session.ticketNumber : null);
  const ticketStatus = session.ok ? session.ticketStatus : null;
  if (ticketId && ticketNumber) {
    const { dispatchSupportInboundAdminEmail } = await import(
      "@/lib/platform-portal/support-center/inbound-admin-email-dispatch"
    );
    adminEmail = await dispatchSupportInboundAdminEmail({
      ticketId,
      ticketNumber,
      ticketStatus,
      body: message,
      messageId: result.messageId,
    });
  }

  return NextResponse.json(
    {
      ok: true,
      messageId: result.messageId,
      deliveryStatus: result.deliveryStatus,
      channel: "secure_web_guest_reply",
      admin_notification: adminEmail,
      admin_ok:
        adminEmail != null &&
        (adminEmail.emailStatus === "sent" || adminEmail.emailStatus === "queued"),
    },
    { headers: NOINDEX },
  );
}
