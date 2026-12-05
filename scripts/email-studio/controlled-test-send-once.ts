/**
 * One-shot Email Studio controlled test-send (Staging YES).
 *
 *   AIPIFY_EMAIL_STUDIO_TEST_SEND_CONFIRM=1 \
 *   AIPIFY_EMAIL_STUDIO_TEST_SEND_OWNER_TOKEN='YES EMAIL_STUDIO_TEST_SEND STAGING recipient=svein@bedriftsystem.no template=partner_application_approved locale=no from="Aipify Group AS <partners@aipify.ai>" reply_to=partners@aipify.ai attempts=1' \
 *   RESEND_API_KEY=… \
 *   npx tsx scripts/email-studio/controlled-test-send-once.ts
 */

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  buildEmailStudioTestSendOwnerToken,
  executeEmailStudioControlledTestSend,
  EMAIL_STUDIO_TEST_SEND_YES,
} from "../../lib/email-studio/test-send-executor";
import { EMAIL_STUDIO_TEST_SEND_ACTIVATED } from "../../lib/email-studio/types";
import { salesPartnerEmailSendGates } from "../../lib/sales-partner-commercial-product/email-engine";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "../../lib/communication/shared-system-email-events";

async function main(): Promise<void> {
  if (process.env.AIPIFY_EMAIL_STUDIO_TEST_SEND_CONFIRM !== "1") {
    throw new Error("refusing_without_AIPIFY_EMAIL_STUDIO_TEST_SEND_CONFIRM=1");
  }
  if (EMAIL_STUDIO_TEST_SEND_ACTIVATED !== false) {
    throw new Error("compile_time_email_studio_test_send_unexpectedly_open");
  }
  if (salesPartnerEmailSendGates().stagingSend || salesPartnerEmailSendGates().productionSend) {
    throw new Error("mass_transport_gates_must_stay_closed");
  }
  if (SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED !== false) {
    throw new Error("compile_time_provider_send_unexpectedly_armed");
  }

  const expected = buildEmailStudioTestSendOwnerToken();
  if (process.env.AIPIFY_EMAIL_STUDIO_TEST_SEND_OWNER_TOKEN?.trim() !== expected) {
    throw new Error("owner_token_must_match_exact_yes_line");
  }

  const result = await executeEmailStudioControlledTestSend();
  const evidence = {
    token: "EMAIL_STUDIO_CONTROLLED_TEST_SEND",
    yes: EMAIL_STUDIO_TEST_SEND_YES,
    result,
    gatesAfter: {
      EMAIL_STUDIO_TEST_SEND_ACTIVATED,
      stagingSend: salesPartnerEmailSendGates().stagingSend,
      productionSend: salesPartnerEmailSendGates().productionSend,
      SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED,
    },
  };

  const outPath = resolve(
    "docs/platform/AIPIFY_EMAIL_STUDIO_FINAL_CONSOLIDATED_ACTIVATION_V1_TEST_SEND_EVIDENCE-Agent3.text",
  );
  writeFileSync(
    outPath,
    [
      "EMAIL_STUDIO_CONTROLLED_TEST_SEND_EVIDENCE",
      `Date: ${new Date().toISOString()}`,
      "",
      JSON.stringify(evidence, null, 2),
      "",
      "END",
      "",
    ].join("\n"),
    "utf8",
  );

  console.log(JSON.stringify(evidence, null, 2));
  if (!result.ok) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
