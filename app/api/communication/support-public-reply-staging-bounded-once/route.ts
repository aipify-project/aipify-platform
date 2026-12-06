import { NextResponse } from "next/server";
import {
  AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
  isResendApiKeyConfigured,
} from "@/lib/communication/activation/resend-preflight";
import {
  BOUNDED_TEST_APPROVED_RECIPIENT,
  BOUNDED_TEST_SEND_ACTIVATED,
  fetchResendEmailStatus,
  prepareBoundedSystemEmailTest,
} from "@/lib/communication/activation/bounded-test-send";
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

export const runtime = "nodejs";
export const maxDuration = 60;

const TO = "svein@bedriftsystem.no";
const OWNER_TOKEN = `YES_V22_BOUNDED_TEST_SEND:${TO}`;
const IDEMPOTENCY_KEY = "support-public-reply-staging-bounded-1";
const EVENT = "support_public_reply" as const;
const RESEND_EMAILS_URL = "https://api.resend.com/emails";

function featureGatesOn(): boolean {
  const transport =
    process.env.SUPPORT_EMAIL_TRANSPORT_ENABLED?.trim().toLowerCase() === "true";
  const delivery =
    process.env.SUPPORT_EMAIL_DELIVERY_LIVE?.trim().toLowerCase() === "true";
  return transport && delivery;
}

function httpWindowOpen(): boolean {
  return process.env.SUPPORT_PUBLIC_REPLY_STAGING_BOUNDED_HTTP?.trim().toLowerCase() === "true";
}

function isPreviewRuntime(): boolean {
  return process.env.VERCEL_ENV === "preview";
}

type Body = {
  confirm?: unknown;
  ownerToken?: unknown;
  to?: unknown;
  idempotencyKey?: unknown;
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
  if (BOUNDED_TEST_SEND_ACTIVATED !== false || BOUNDED_TEST_APPROVED_RECIPIENT != null) {
    return NextResponse.json({ ok: false, reason: "compile_time_bounded_gate_open" }, { status: 500 });
  }
  if (SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED !== false) {
    return NextResponse.json(
      { ok: false, reason: "compile_time_provider_send_unexpectedly_armed" },
      { status: 500 },
    );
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

  // Prove unrelated queued/held mail cannot drain while compile-time provider arm is false.
  const probeDraft = prepareSharedSystemEmailEvent({
    event: EVENT,
    locale: "no",
    tenantBrandKey: "aipify_platform_support",
    recipientRef: "ticket:staging-bounded-probe",
    correlationId: "support-public-reply-staging-probe",
  });
  const held = enqueueSystemEmailOutbox(probeDraft);
  if (held.state !== "held" || held.deliveryAllowed !== false) {
    return NextResponse.json(
      { ok: false, reason: `unexpected_outbox_state_${held.state}` },
      { status: 500 },
    );
  }

  process.env.AIPIFY_BOUNDED_TEST_OWNER_TOKEN = OWNER_TOKEN;
  process.env.AIPIFY_BOUNDED_TEST_PROVIDER_ARM = "1";

  try {
    const prepared = prepareBoundedSystemEmailTest({
      locale: "no",
      requestedRecipient: TO,
      includeRecruitmentCta: false,
      requireProviderArm: true,
    });
    if (!prepared.ok) {
      return NextResponse.json({ ok: false, reason: "prepare_failed", prepared }, { status: 422 });
    }

    const subject = "Aipify Support — Staging bounded public reply test";
    const bodyText =
      "Dette er én autorisert Staging-test av support_public_reply via eksisterende Resend-infrastruktur. Ikke masseutsendelse. Ikke Production.";
    const html = `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#111">
<p>${bodyText}</p>
<p style="color:#666;font-size:12px">event=${EVENT} · idempotency=${IDEMPOTENCY_KEY} · Aipify Group AS</p>
</body></html>`;

    const apiKey = process.env.RESEND_API_KEY!.trim();
    const res = await fetch(RESEND_EMAILS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": IDEMPOTENCY_KEY,
      },
      body: JSON.stringify({
        from: AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
        to: [TO],
        subject,
        html,
        text: bodyText,
      }),
    });
    const json = (await res.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!res.ok || !json?.id) {
      return NextResponse.json(
        {
          ok: false,
          reason: "send_failed",
          status: res.status,
          error: json?.message ?? null,
        },
        { status: 502 },
      );
    }

    const providerId = json.id;
    await new Promise((r) => setTimeout(r, 2500));
    let status = await fetchResendEmailStatus(providerId);
    if (status.ok && (!status.snapshot.lastEvent || status.snapshot.lastEvent === "queued")) {
      await new Promise((r) => setTimeout(r, 4000));
      status = await fetchResendEmailStatus(providerId);
    }

    const heldAfter = enqueueSystemEmailOutbox({
      ...probeDraft,
      idempotencyKey: `${probeDraft.idempotencyKey}:after`,
    });

    return NextResponse.json({
      ok: true,
      token: "SUPPORT_PUBLIC_REPLY_STAGING_BOUNDED_SEND_COMPLETE",
      environment: "staging_preview",
      coreProject: "auedugihkduoaikfusqe",
      event: EVENT,
      sentAtIso: new Date().toISOString(),
      from: AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
      to: TO,
      subject,
      idempotencyKey: IDEMPOTENCY_KEY,
      providerMessageId: providerId,
      resend: {
        statusOk: status.ok,
        lastEvent: status.ok ? status.snapshot.lastEvent : null,
        createdAt: status.ok ? status.snapshot.createdAt : null,
        statusError: status.ok ? null : status.error,
      },
      featureGates: {
        SUPPORT_EMAIL_TRANSPORT_ENABLED: true,
        SUPPORT_EMAIL_DELIVERY_LIVE: true,
      },
      outboxSafety: {
        beforeSend: held.state,
        afterSend: heldAfter.state,
        deliveryAllowed: false,
        compileTimeProviderArmed: SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
      },
    });
  } finally {
    delete process.env.AIPIFY_BOUNDED_TEST_OWNER_TOKEN;
    delete process.env.AIPIFY_BOUNDED_TEST_PROVIDER_ARM;
  }
}

export async function GET() {
  return NextResponse.json(
    {
      ok: false,
      reason: "method_not_allowed",
      httpWindowOpen: httpWindowOpen(),
      previewRuntime: isPreviewRuntime(),
      featureGatesOn: featureGatesOn(),
    },
    { status: 405 },
  );
}
