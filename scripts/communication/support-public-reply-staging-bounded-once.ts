/**
 * Staging-only: one Support public-reply bounded send.
 * Reuses existing Resend + AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT.
 * Compile-time SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED stays false — process-local arm only.
 *
 * Usage:
 *   SUPPORT_EMAIL_TRANSPORT_ENABLED=true \
 *   SUPPORT_EMAIL_DELIVERY_LIVE=true \
 *   AIPIFY_BOUNDED_TEST_CONFIRM=1 \
 *   RESEND_API_KEY=… \
 *   npx tsx scripts/communication/support-public-reply-staging-bounded-once.ts
 */

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
  isResendApiKeyConfigured,
} from "../../lib/communication/activation/resend-preflight";
import {
  BOUNDED_TEST_APPROVED_RECIPIENT,
  BOUNDED_TEST_SEND_ACTIVATED,
  fetchResendEmailStatus,
  prepareBoundedSystemEmailTest,
} from "../../lib/communication/activation/bounded-test-send";
import {
  SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
  SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
  prepareSharedSystemEmailEvent,
} from "../../lib/communication/shared-system-email-events";
import { enqueueSystemEmailOutbox } from "../../lib/communication/system-email-outbox";
import {
  AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
  AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED,
} from "../../lib/communication/aipify-newsletter";

const TO = "svein@bedriftsystem.no";
const OWNER_TOKEN = `YES_V22_BOUNDED_TEST_SEND:${TO}`;
const IDEMPOTENCY_KEY = "support-public-reply-staging-bounded-1";
const RESEND_EMAILS_URL = "https://api.resend.com/emails";
const EVENT = "support_public_reply" as const;

async function main(): Promise<void> {
  if (process.env.AIPIFY_BOUNDED_TEST_CONFIRM !== "1") {
    throw new Error("refusing_to_send_without_AIPIFY_BOUNDED_TEST_CONFIRM=1");
  }
  if (process.env.SUPPORT_EMAIL_TRANSPORT_ENABLED?.trim().toLowerCase() !== "true") {
    throw new Error("SUPPORT_EMAIL_TRANSPORT_ENABLED_must_be_true");
  }
  if (process.env.SUPPORT_EMAIL_DELIVERY_LIVE?.trim().toLowerCase() !== "true") {
    throw new Error("SUPPORT_EMAIL_DELIVERY_LIVE_must_be_true");
  }
  if (!SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED) {
    throw new Error("transport_master_off");
  }
  if (AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED || AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED) {
    throw new Error("newsletter_must_stay_off");
  }
  if (BOUNDED_TEST_SEND_ACTIVATED !== false || BOUNDED_TEST_APPROVED_RECIPIENT != null) {
    throw new Error("compile_time_bounded_gate_unexpectedly_open");
  }
  if (SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED !== false) {
    throw new Error("compile_time_provider_send_unexpectedly_armed");
  }
  if (!isResendApiKeyConfigured()) {
    throw new Error("resend_api_key_not_configured");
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
    throw new Error(`unexpected_outbox_state_${held.state}`);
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
      console.error(JSON.stringify({ ok: false, prepared }, null, 2));
      process.exitCode = 1;
      return;
    }

    // Support-specific subject/body while keeping shared From identity.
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
      console.error(
        JSON.stringify(
          {
            ok: false,
            reason: "send_failed",
            status: res.status,
            error: json?.message ?? null,
          },
          null,
          2,
        ),
      );
      process.exitCode = 1;
      return;
    }

    const providerId = json.id;
    await new Promise((r) => setTimeout(r, 2500));
    let status = await fetchResendEmailStatus(providerId);
    if (status.ok && (!status.snapshot.lastEvent || status.snapshot.lastEvent === "queued")) {
      await new Promise((r) => setTimeout(r, 4000));
      status = await fetchResendEmailStatus(providerId);
    }

    // Re-check held outbox semantics after send (compile-time arm still false).
    const heldAfter = enqueueSystemEmailOutbox({
      ...probeDraft,
      idempotencyKey: `${probeDraft.idempotencyKey}:after`,
    });

    const evidence = {
      token: "SUPPORT_PUBLIC_REPLY_STAGING_BOUNDED_SEND_COMPLETE",
      environment: "staging",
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
      notes: [
        "Exactly one recipient.",
        "No Production.",
        "No bulk.",
        "No new Resend account/key/domain.",
        "Unrelated outbox remains held — compile-time provider arm stays false.",
        "Owner confirms inbox receipt.",
      ],
    };

    const outPath = resolve(
      "docs/platform/AIPIFY_SUPPORT_PUBLIC_REPLY_STAGING_BOUNDED_SEND_EVIDENCE.text",
    );
    writeFileSync(
      outPath,
      [
        "SUPPORT_PUBLIC_REPLY_STAGING_BOUNDED_SEND_EVIDENCE",
        `Date: ${evidence.sentAtIso}`,
        `Owner: YES ACTIVATE SUPPORT EMAIL FEATURE GATES Staging + YES BOUNDED SUPPORT PUBLIC REPLY TEST SEND Staging`,
        "",
        JSON.stringify(evidence, null, 2),
        "",
        "END",
        "",
      ].join("\n"),
      "utf8",
    );
    console.log(JSON.stringify(evidence, null, 2));
    console.log(`evidence_written=${outPath}`);
  } finally {
    delete process.env.AIPIFY_BOUNDED_TEST_OWNER_TOKEN;
    delete process.env.AIPIFY_BOUNDED_TEST_PROVIDER_ARM;
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
