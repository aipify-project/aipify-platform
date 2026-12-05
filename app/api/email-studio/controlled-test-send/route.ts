/**
 * Staging one-shot Email Studio controlled test-send HTTP arm.
 * Uses Preview/runtime RESEND_API_KEY — never pulls or logs secrets.
 * Mass Sales Partner send gates remain closed.
 */

import { NextResponse } from "next/server";
import { fetchResendEmailStatus } from "@/lib/communication/activation/bounded-test-send";
import {
  SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
  SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
} from "@/lib/communication/shared-system-email-events";
import { salesPartnerEmailSendGates } from "@/lib/sales-partner-commercial-product/email-engine";
import {
  EMAIL_STUDIO_TEST_SEND_YES,
  buildEmailStudioTestSendOwnerToken,
  executeEmailStudioControlledTestSend,
  isEmailStudioControlledTestSendHttpActivated,
  isEmailStudioTestSendGateClosed,
  readPriorEmailStudioTestSendProviderId,
} from "@/lib/email-studio/test-send-executor";
import { EMAIL_STUDIO_TEST_SEND_ACTIVATED } from "@/lib/email-studio/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Body = {
  ownerToken?: unknown;
  confirm?: unknown;
  recipient?: unknown;
  templateKey?: unknown;
  locale?: unknown;
};

export async function POST(request: Request) {
  if (EMAIL_STUDIO_TEST_SEND_ACTIVATED !== false) {
    return NextResponse.json({ ok: false, reason: "compile_time_unexpectedly_open" }, { status: 500 });
  }
  if (salesPartnerEmailSendGates().stagingSend || salesPartnerEmailSendGates().productionSend) {
    return NextResponse.json({ ok: false, reason: "mass_transport_must_stay_closed" }, { status: 403 });
  }
  if (SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED !== false) {
    return NextResponse.json({ ok: false, reason: "provider_send_unexpectedly_armed" }, { status: 403 });
  }
  if (!SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED) {
    return NextResponse.json({ ok: false, reason: "transport_master_off" }, { status: 403 });
  }
  if (!isEmailStudioControlledTestSendHttpActivated()) {
    const prior = readPriorEmailStudioTestSendProviderId();
    return NextResponse.json(
      {
        ok: false,
        reason: isEmailStudioTestSendGateClosed() ? "gate_closed" : "http_arm_inactive",
        priorProviderId: prior,
      },
      { status: 403 },
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ ok: false, reason: "invalid_json" }, { status: 400 });
  }

  const confirm = typeof body.confirm === "string" ? body.confirm.trim() : "";
  if (confirm !== "SEND_ONE") {
    return NextResponse.json({ ok: false, reason: "confirm_required" }, { status: 400 });
  }

  const recipient =
    typeof body.recipient === "string"
      ? body.recipient.trim().toLowerCase()
      : EMAIL_STUDIO_TEST_SEND_YES.recipient;
  const templateKey =
    typeof body.templateKey === "string"
      ? body.templateKey.trim()
      : EMAIL_STUDIO_TEST_SEND_YES.templateKey;
  const locale =
    typeof body.locale === "string" ? body.locale.trim() : EMAIL_STUDIO_TEST_SEND_YES.locale;
  const ownerToken = typeof body.ownerToken === "string" ? body.ownerToken.trim() : "";

  if (recipient !== EMAIL_STUDIO_TEST_SEND_YES.recipient) {
    return NextResponse.json({ ok: false, reason: "recipient_mismatch" }, { status: 403 });
  }
  if (templateKey !== EMAIL_STUDIO_TEST_SEND_YES.templateKey) {
    return NextResponse.json({ ok: false, reason: "template_mismatch" }, { status: 403 });
  }
  if (locale !== EMAIL_STUDIO_TEST_SEND_YES.locale) {
    return NextResponse.json({ ok: false, reason: "locale_mismatch" }, { status: 403 });
  }

  const expected = buildEmailStudioTestSendOwnerToken({ recipient, templateKey, locale });
  if (ownerToken !== expected) {
    return NextResponse.json({ ok: false, reason: "owner_token_mismatch" }, { status: 403 });
  }
  if (process.env.AIPIFY_EMAIL_STUDIO_TEST_SEND_OWNER_TOKEN?.trim() !== expected) {
    return NextResponse.json({ ok: false, reason: "owner_token_env_mismatch" }, { status: 403 });
  }

  const send = await executeEmailStudioControlledTestSend();
  if (!send.ok) {
    const status =
      send.reason === "prior_acceptance" || send.reason === "gate_closed" ? 409 : 422;
    return NextResponse.json(
      {
        ok: false,
        send,
        yes: EMAIL_STUDIO_TEST_SEND_YES,
        gates: {
          EMAIL_STUDIO_TEST_SEND_ACTIVATED,
          stagingSend: salesPartnerEmailSendGates().stagingSend,
          productionSend: salesPartnerEmailSendGates().productionSend,
          SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
        },
      },
      { status },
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
    send,
    providerStatus: status.ok
      ? {
          id: status.snapshot.id,
          lastEvent: status.snapshot.lastEvent,
          createdAt: status.snapshot.createdAt,
        }
      : { error: status.error },
    yes: EMAIL_STUDIO_TEST_SEND_YES,
    gates: {
      EMAIL_STUDIO_TEST_SEND_ACTIVATED,
      stagingSend: salesPartnerEmailSendGates().stagingSend,
      productionSend: salesPartnerEmailSendGates().productionSend,
      SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
      note: "Close HTTP arm after this attempt (CLOSED=1 + remove HTTP_ACTIVATED).",
    },
  });
}
