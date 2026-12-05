/**
 * Staging paid Kompis — run all six Email Studio assist actions once under exact YES.
 * Reports routing/price preflight first and stops on material mismatch.
 *
 *   EMAIL_STUDIO_KOMPIS_PAID_ACTIVATED=true \
 *   AIPIFY_CORE_ENV=staging \
 *   AIPIFY_STAGING_MERCHANT_GATES=1 \
 *   AIPIFY_KOMPIS_AI_API_KEY=… \
 *   AIPIFY_EMAIL_STUDIO_KOMPIS_PAID_CONFIRM=1 \
 *   npx tsx scripts/email-studio/kompis-paid-six-actions-once.ts
 */

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { EMAIL_STUDIO_KOMPIS_ACTIONS } from "../../lib/email-studio/kompis-assist";
import {
  EMAIL_STUDIO_KOMPIS_PAID_YES,
  getEmailStudioKompisPaidUsageSnapshot,
  preflightEmailStudioKompisPaidRouting,
} from "../../lib/email-studio/kompis-paid";
import { completeEmailStudioKompisPaidAssist } from "../../lib/email-studio/kompis-paid-completion";

const SAMPLE_ORG = "00000000-0000-4000-8000-emailstudio0001";
const SAMPLE_BODY =
  "Hey, thanks for joining our seller program. We will share {{product_name}} details soon.";

async function main(): Promise<void> {
  if (process.env.AIPIFY_EMAIL_STUDIO_KOMPIS_PAID_CONFIRM !== "1") {
    throw new Error("refusing_without_AIPIFY_EMAIL_STUDIO_KOMPIS_PAID_CONFIRM=1");
  }

  const preflight = preflightEmailStudioKompisPaidRouting();
  if (!preflight.ok) {
    const blocked = {
      ok: false,
      stoppedBeforePaidCalls: true,
      yes: EMAIL_STUDIO_KOMPIS_PAID_YES,
      preflight,
    };
    const outPath = resolve(
      "docs/platform/AIPIFY_EMAIL_STUDIO_FINAL_CONSOLIDATED_ACTIVATION_V1_KOMPIS_PAID_EVIDENCE-Agent3.text",
    );
    writeFileSync(outPath, `${JSON.stringify(blocked, null, 2)}\n`, "utf8");
    console.log(JSON.stringify(blocked, null, 2));
    process.exitCode = 1;
    return;
  }

  console.log(
    JSON.stringify(
      {
        preflightBeforeFirstPaidCall: preflight,
        note: "Proceeding — profile/provider/model/price match sealed pack.",
      },
      null,
      2,
    ),
  );

  const results = [];
  let totalUsd = 0;
  for (const action of EMAIL_STUDIO_KOMPIS_ACTIONS) {
    const completed = await completeEmailStudioKompisPaidAssist({
      organizationId: SAMPLE_ORG,
      action,
      text: SAMPLE_BODY,
      targetLocale: "no",
    });
    results.push({ action, completed });
    if (completed.ok) totalUsd += completed.estimatedUsd;
    if (!completed.ok) break;
  }

  const evidence = {
    ok: results.every((row) => row.completed.ok),
    yes: EMAIL_STUDIO_KOMPIS_PAID_YES,
    preflight,
    results,
    totalEstimatedUsd: Math.round(totalUsd * 1_000_000) / 1_000_000,
    usage: getEmailStudioKompisPaidUsageSnapshot(SAMPLE_ORG),
    draftOnly: true,
    mutatesCustomerKompisRuntime: false,
  };

  const outPath = resolve(
    "docs/platform/AIPIFY_EMAIL_STUDIO_FINAL_CONSOLIDATED_ACTIVATION_V1_KOMPIS_PAID_EVIDENCE-Agent3.text",
  );
  writeFileSync(outPath, `${JSON.stringify(evidence, null, 2)}\n`, "utf8");
  console.log(JSON.stringify(evidence, null, 2));
  if (!evidence.ok) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
