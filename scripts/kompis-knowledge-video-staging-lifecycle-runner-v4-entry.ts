/**
 * V4 CLI entry — every live path re-reads and verifies env gates (never hardcodes YES/EXECUTE/sessions/binding).
 * Default dry-run: network-forbidden + isolated mock only.
 */

import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { STAGING_KOMPIS_VIDEO_PROJECT_REF } from "../lib/platform-kompis-knowledge-video/staging-lifecycle-runner-guards";
import { runStagingKompisVideoLifecycleV3 } from "../lib/platform-kompis-knowledge-video/staging-lifecycle-execution-v3";
import {
  assertLiveExecutionGates,
  readLiveGateEnvFromProcess,
} from "../lib/platform-kompis-knowledge-video/staging-lifecycle-live-gates";
import {
  STAGING_SUPABASE_API_HOST,
  createIsolatedMockLifecycleTransport,
  createLiveAppRouteTransport,
  createNetworkForbiddenTransport,
} from "../lib/platform-kompis-knowledge-video/staging-lifecycle-transport";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixtureAbs = join(root, "fixtures/staging/kompis-knowledge-video-synth-v3.mp4");
const EXPECTED_FIXTURE_SHA256 =
  "0d2743ce2a0b82f5dd6a3bb248fbf8d7632215699f24f431c787087921bbe870";

const mode = process.env.PLATFORM_KOMPIS_VIDEO_V4_ENTRY_MODE || "dry_run";

if (mode === "dry_run") {
  let threw = false;
  try {
    await runStagingKompisVideoLifecycleV3({
      mode: "dry_run",
      runId: "cli-forbidden",
      projectRef: STAGING_KOMPIS_VIDEO_PROJECT_REF,
      yesToken: null,
      appOrigin: "https://staging.example.com",
      sessionsPresent: {},
      backendEvidence: null,
      fixtureAbsolutePath: fixtureAbs,
      expectedFixtureSha256: EXPECTED_FIXTURE_SHA256,
      http: createNetworkForbiddenTransport("cli_dry_run_network_forbidden"),
    });
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    threw =
      msg.includes("dry-run must not perform network I/O") ||
      msg.includes("cli_dry_run_network_forbidden");
  }
  if (!threw) {
    console.error("FAIL DRY_RUN_MUST_BLOCK_NETWORK");
    process.exit(1);
  }

  const journal = await runStagingKompisVideoLifecycleV3({
    mode: "dry_run",
    runId: "cli-mock",
    projectRef: STAGING_KOMPIS_VIDEO_PROJECT_REF,
    yesToken: null,
    appOrigin: "https://staging.example.com",
    sessionsPresent: {},
    backendEvidence: null,
    fixtureAbsolutePath: fixtureAbs,
    expectedFixtureSha256: EXPECTED_FIXTURE_SHA256,
    http: createIsolatedMockLifecycleTransport(readFileSync(fixtureAbs)),
  });
  const byId = Object.fromEntries(journal.steps.map((s) => [s.id, s.status]));
  if (byId.CREATE_DRAFT !== "PASS" || byId.ARCHIVE !== "PASS") {
    console.error("FAIL DRY_RUN_MOCK_LIFECYCLE", JSON.stringify(byId));
    process.exit(1);
  }
  const actual = createHash("sha256").update(readFileSync(fixtureAbs)).digest("hex");
  if (actual !== EXPECTED_FIXTURE_SHA256) {
    console.error("FAIL FIXTURE_SHA256_MISMATCH_IN_ENTRY");
    process.exit(1);
  }
  console.log("PASS V4_LOCAL_DRY_RUN_CONTRACTS — no Staging writes performed");
  process.exit(0);
}

if (mode !== "live") {
  console.error("FAIL UNKNOWN_ENTRY_MODE");
  process.exit(1);
}

// Direct entry without YES/EXECUTE must fail closed here (do not construct approval).
const gates = assertLiveExecutionGates(readLiveGateEnvFromProcess(process.env));
if (!gates.ok) {
  console.error(`BLOCKED LIVE_ENTRY_GATE — ${gates.reason}`);
  process.exit(2);
}

const runId = `v4-${randomUUID().slice(0, 8)}`;
const journalDir = join(root, "tmp", "kompis-video-staging-journals");
mkdirSync(journalDir, { recursive: true });
const journalPath = join(journalDir, `${runId}.json`);

const persist = (journal: unknown) => {
  writeFileSync(journalPath, JSON.stringify(journal, null, 2));
};

let http;
try {
  http = createLiveAppRouteTransport({
    appOrigin: gates.appOrigin,
    stagingSupabaseHost: STAGING_SUPABASE_API_HOST,
  });
} catch (e) {
  console.error(`BLOCKED LIVE_TRANSPORT — ${String((e as Error)?.message ?? e)}`);
  process.exit(2);
}

const journal = await runStagingKompisVideoLifecycleV3({
  mode: "live",
  runId,
  projectRef: STAGING_KOMPIS_VIDEO_PROJECT_REF,
  yesToken: gates.yesToken,
  executeFlag: gates.executeFlag,
  appOrigin: gates.appOrigin,
  sessionsPresent: gates.sessionsPresent,
  sessionTokens: gates.sessionTokens,
  backendEvidence: {
    observedProjectRef: gates.backendEvidencePending.observedProjectRef,
    observedOrigin: gates.backendEvidencePending.observedOrigin,
    // Never true from env alone — orchestrator confirms via Staging signed_url host.
    authorizedReadConfirmed: gates.backendEvidencePending.authorizedReadConfirmed,
  },
  fixtureAbsolutePath: fixtureAbs,
  expectedFixtureSha256: EXPECTED_FIXTURE_SHA256,
  http,
  persistJournal: persist,
});
persist(journal);
console.log("JOURNAL", journalPath);
console.log("STEPS", journal.steps.map((s) => `${s.id}=${s.status}`).join(" "));
const failed = journal.steps.filter((s) => s.status === "FAIL" || s.status === "BLOCKED");
if (failed.length) {
  console.error(
    "LIVE_INCOMPLETE",
    failed.map((s) => `${s.id}:${s.detail}`).join(" | "),
  );
  process.exit(3);
}
console.log("PASS V4_LIVE_LIFECYCLE");
