import { NextResponse } from "next/server";
import {
  BOUNDED_TEST_HTTP_ALLOWED_RECIPIENT,
  BOUNDED_TEST_HTTP_ENDPOINT_ACTIVATED,
} from "@/lib/communication/activation/bounded-test-http";
import {
  executeBoundedSystemEmailTestSend,
  fetchResendEmailStatus,
} from "@/lib/communication/activation/bounded-test-send";
import {
  AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
  AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED,
} from "@/lib/communication/aipify-newsletter";
import { SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED } from "@/lib/communication/shared-system-email-events";

export const runtime = "nodejs";
export const maxDuration = 60;

type Body = {
  ownerToken?: unknown;
  to?: unknown;
  confirm?: unknown;
  locale?: unknown;
};

export async function POST(request: Request) {
  if (!BOUNDED_TEST_HTTP_ENDPOINT_ACTIVATED) {
    return NextResponse.json({ ok: false, reason: "endpoint_deactivated" }, { status: 403 });
  }
  if (!SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED) {
    return NextResponse.json({ ok: false, reason: "transport_master_off" }, { status: 403 });
  }
  if (AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED || AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED) {
    return NextResponse.json({ ok: false, reason: "newsletter_must_stay_off" }, { status: 403 });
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
  const locale = body.locale === "no" ? "no" : null;

  if (confirm !== "SEND_ONE") {
    return NextResponse.json({ ok: false, reason: "confirm_required" }, { status: 400 });
  }
  if (!locale) {
    return NextResponse.json({ ok: false, reason: "locale_must_be_no" }, { status: 400 });
  }
  if (to !== BOUNDED_TEST_HTTP_ALLOWED_RECIPIENT) {
    return NextResponse.json({ ok: false, reason: "recipient_not_allowlisted" }, { status: 403 });
  }
  if (ownerToken !== `YES_V22_BOUNDED_TEST_SEND:${BOUNDED_TEST_HTTP_ALLOWED_RECIPIENT}`) {
    return NextResponse.json({ ok: false, reason: "owner_token_mismatch" }, { status: 403 });
  }

  const send = await executeBoundedSystemEmailTestSend({
    ownerToken,
    to,
    locale: "no",
  });

  if (!send.ok) {
    return NextResponse.json({ ok: false, send }, { status: 422 });
  }

  // Allow Resend to attach last_event before status read.
  await new Promise((r) => setTimeout(r, 2500));
  let status = await fetchResendEmailStatus(send.providerId);
  if (status.ok && (!status.snapshot.lastEvent || status.snapshot.lastEvent === "queued")) {
    await new Promise((r) => setTimeout(r, 4000));
    status = await fetchResendEmailStatus(send.providerId);
  }

  return NextResponse.json({
    ok: true,
    token: "TRANSPORT_BOUNDED_TEST_SEND_COMPLETE",
    send: {
      providerId: send.providerId,
      acceptedAtIso: send.acceptedAtIso,
      from: send.from,
      to: send.to,
      subject: send.subject,
      locale: send.locale,
      recruitHref: send.recruitHref,
      idempotencyKey: send.idempotencyKey,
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
    gates: {
      BOUNDED_TEST_HTTP_ENDPOINT_ACTIVATED,
      SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
      AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
      AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED,
    },
  });
}

export async function GET() {
  return NextResponse.json(
    {
      ok: false,
      reason: "method_not_allowed",
      endpointActivated: BOUNDED_TEST_HTTP_ENDPOINT_ACTIVATED,
    },
    { status: 405 },
  );
}
