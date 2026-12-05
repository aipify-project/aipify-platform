/**
 * V4 CLI entry — imported via Node strip-types loader from runner-v4.mjs.
 * Default dry-run uses network-forbidden + isolated mock only.
 * Live path uses createLiveAppRouteTransport after env gates in the .mjs wrapper.
 */

import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4,
  STAGING_KOMPIS_VIDEO_PROJECT_REF,
} from "../lib/platform-kompis-knowledge-video/staging-lifecycle-runner-guards";
import { runStagingKompisVideoLifecycleV3 } from "../lib/platform-kompis-knowledge-video/staging-lifecycle-execution-v3";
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

const appOrigin = (process.env.PLATFORM_KOMPIS_VIDEO_STAGING_APP_ORIGIN || "").replace(/\/$/, "");
const bindingRef = process.env.PLATFORM_KOMPIS_VIDEO_STAGING_OBSERVED_PROJECT_REF || "";
const bindingOrigin = (process.env.PLATFORM_KOMPIS_VIDEO_STAGING_OBSERVED_ORIGIN || "").replace(
  /\/$/,
  "",
);
const runId = `v4-${randomUUID().slice(0, 8)}`;
const journalDir = join(root, "tmp", "kompis-video-staging-journals");
mkdirSync(journalDir, { recursive: true });
const journalPath = join(journalDir, `${runId}.json`);

const persist = (journal: unknown) => {
  writeFileSync(journalPath, JSON.stringify(journal, null, 2));
};

const http = createLiveAppRouteTransport({
  appOrigin,
  stagingSupabaseHost: STAGING_SUPABASE_API_HOST,
});

const journal = await runStagingKompisVideoLifecycleV3({
  mode: "live",
  runId,
  projectRef: STAGING_KOMPIS_VIDEO_PROJECT_REF,
  yesToken: STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4,
  executeFlag: true,
  appOrigin,
  sessionsPresent: {
    platform_admin: true,
    app_same_tenant: true,
    growth_partner_own_scope: true,
    merchant: true,
    unrelated_tenant: true,
    signed_out: true,
  },
  sessionTokens: {
    platform_admin: process.env.PLATFORM_KOMPIS_VIDEO_SESSION_PLATFORM_ADMIN,
    app_same_tenant: process.env.PLATFORM_KOMPIS_VIDEO_SESSION_APP_SAME_TENANT,
    growth_partner_own_scope: process.env.PLATFORM_KOMPIS_VIDEO_SESSION_GROWTH_PARTNER_OWN_SCOPE,
    merchant: process.env.PLATFORM_KOMPIS_VIDEO_SESSION_MERCHANT,
    unrelated_tenant: process.env.PLATFORM_KOMPIS_VIDEO_SESSION_UNRELATED_TENANT,
  },
  backendEvidence: {
    observedProjectRef: bindingRef,
    observedOrigin: bindingOrigin,
    authorizedReadConfirmed: true,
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
