/**
 * One-shot V22 bounded test send.
 * Requires RESEND_API_KEY in env. Never prints the key.
 * Closes runtime arm after the single attempt (see executeBoundedSystemEmailTestSend).
 *
 * Usage:
 *   AIPIFY_BOUNDED_TEST_CONFIRM=1 npx tsx scripts/communication/v22-bounded-test-send-once.ts
 */

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  BOUNDED_TEST_APPROVED_RECIPIENT,
  BOUNDED_TEST_SEND_ACTIVATED,
  executeBoundedSystemEmailTestSend,
  fetchResendEmailStatus,
} from "../../lib/communication/activation/bounded-test-send";
import {
  SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
  SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
} from "../../lib/communication/shared-system-email-events";
import {
  AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
  AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED,
} from "../../lib/communication/aipify-newsletter";

const TO = "svein@aipify.ai";
const OWNER_TOKEN = `YES_V22_BOUNDED_TEST_SEND:${TO}`;

async function main(): Promise<void> {
  if (process.env.AIPIFY_BOUNDED_TEST_CONFIRM !== "1") {
    throw new Error("refusing_to_send_without_AIPIFY_BOUNDED_TEST_CONFIRM=1");
  }
  if (!SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED) {
    throw new Error("transport_master_off");
  }
  if (AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED || AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED) {
    throw new Error("newsletter_must_stay_off");
  }
  // Compile-time gates must remain closed in repo; this process uses runtime owner token only.
  if (BOUNDED_TEST_SEND_ACTIVATED !== false || BOUNDED_TEST_APPROVED_RECIPIENT != null) {
    throw new Error("compile_time_bounded_gate_unexpectedly_open");
  }
  if (SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED !== false) {
    throw new Error("compile_time_provider_send_unexpectedly_armed");
  }
  if (!process.env.RESEND_API_KEY?.trim()) {
    throw new Error("resend_api_key_not_configured");
  }

  const send = await executeBoundedSystemEmailTestSend({
    ownerToken: OWNER_TOKEN,
    to: TO,
    locale: "no",
  });

  if (!send.ok) {
    console.error(JSON.stringify({ ok: false, send }, null, 2));
    process.exitCode = 1;
    return;
  }

  // Brief wait for Resend to attach last_event
  await new Promise((r) => setTimeout(r, 2500));
  let status = await fetchResendEmailStatus(send.providerId);
  if (status.ok && (!status.snapshot.lastEvent || status.snapshot.lastEvent === "queued")) {
    await new Promise((r) => setTimeout(r, 4000));
    status = await fetchResendEmailStatus(send.providerId);
  }

  const evidence = {
    token: "TRANSPORT_BOUNDED_TEST_SEND_COMPLETE",
    sentAtIso: send.acceptedAtIso,
    from: send.from,
    to: send.to,
    subject: send.subject,
    locale: send.locale,
    recruitHref: send.recruitHref,
    idempotencyKey: send.idempotencyKey,
    resend: {
      providerId: send.providerId,
      statusOk: status.ok,
      lastEvent: status.ok ? status.snapshot.lastEvent : null,
      createdAt: status.ok ? status.snapshot.createdAt : null,
      statusError: status.ok ? null : status.error,
      statusTo: status.ok ? status.snapshot.to : null,
      statusFrom: status.ok ? status.snapshot.from : null,
      statusSubject: status.ok ? status.snapshot.subject : null,
    },
    gatesAfterSend: {
      BOUNDED_TEST_SEND_ACTIVATED,
      BOUNDED_TEST_APPROVED_RECIPIENT,
      SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
      SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
      AIPIFY_NEWSLETTER_SCHEDULE_ACTIVATED,
      AIPIFY_NEWSLETTER_TRANSPORT_ALLOWED,
      runtimeOwnerTokenPresent: Boolean(process.env.AIPIFY_BOUNDED_TEST_OWNER_TOKEN),
      runtimeProviderArmPresent: Boolean(process.env.AIPIFY_BOUNDED_TEST_PROVIDER_ARM),
    },
    notes: [
      "Exactly one recipient.",
      "No suppressed outbox release.",
      "Newsletter schedule remains OFF.",
      "Compile-time bounded + provider-send gates remain closed after send.",
    ],
  };

  const outPath = resolve(
    "docs/platform/AIPIFY_AGENT_3_BOUNDED_TEST_SEND_EVIDENCE.text",
  );
  const text = [
    "BOUNDED_TEST_SEND_EVIDENCE",
    `Date: ${new Date().toISOString()}`,
    `Owner token: ${OWNER_TOKEN}`,
    "",
    JSON.stringify(evidence, null, 2),
    "",
    "END",
    "",
  ].join("\n");
  writeFileSync(outPath, text, "utf8");
  console.log(JSON.stringify(evidence, null, 2));
  console.log(`evidence_written=${outPath}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
