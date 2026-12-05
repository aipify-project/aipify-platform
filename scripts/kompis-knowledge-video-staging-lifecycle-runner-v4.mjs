#!/usr/bin/env node
/**
 * V4 Staging lifecycle runner CLI — executable real-route harness.
 * Default: dry-run (unit contracts + network-forbidden; no Staging writes).
 * Live: exact V4 YES + EXECUTE=1 + distinct sessions + Staging backend binding.
 * Uses locked Node strip-types loader — never npx --yes.
 * Does not invoke historical / V2 / V3 write paths. Does not regenerate fixtures.
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const register = join(root, "scripts", "register-strip-loader.mjs");
const entry = join(root, "scripts", "kompis-knowledge-video-staging-lifecycle-runner-v4-entry.ts");
const fixtureRel = "fixtures/staging/kompis-knowledge-video-synth-v3.mp4";
const fixtureAbs = join(root, fixtureRel);
/** Sealed expected hash — fail closed on mismatch; do not regenerate. */
const EXPECTED_FIXTURE_SHA256 =
  "0d2743ce2a0b82f5dd6a3bb248fbf8d7632215699f24f431c787087921bbe870";

const STAGING_REF = "auedugihkduoaikfusqe";
const V4_YES = "YES_PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_V4_AUEDUGIH";

function runNodeTest(relPath) {
  const result = spawnSync(
    process.execPath,
    ["--experimental-strip-types", "--import", register, "--test", join(root, relPath)],
    { cwd: root, stdio: "inherit", env: process.env },
  );
  return result.status ?? 1;
}

function runEntry(mode) {
  const result = spawnSync(
    process.execPath,
    ["--experimental-strip-types", "--import", register, entry],
    {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, PLATFORM_KOMPIS_VIDEO_V4_ENTRY_MODE: mode },
    },
  );
  return result.status ?? 1;
}

if (!existsSync(fixtureAbs)) {
  console.error("FAIL FIXTURE_MISSING — do not regenerate silently");
  process.exit(1);
}
const actual = createHash("sha256").update(readFileSync(fixtureAbs)).digest("hex");
if (actual !== EXPECTED_FIXTURE_SHA256) {
  console.error(`FAIL FIXTURE_SHA256_MISMATCH actual=${actual} expected=${EXPECTED_FIXTURE_SHA256}`);
  process.exit(1);
}
console.log(`PASS FIXTURE_SHA256 ${EXPECTED_FIXTURE_SHA256}`);

const testFiles = [
  "lib/platform-kompis-knowledge-video/staging-lifecycle-runner-guards.test.ts",
  "lib/platform-kompis-knowledge-video/staging-lifecycle-execution-v3.test.ts",
  "lib/platform-kompis-knowledge-video/staging-lifecycle-transport.test.ts",
  "lib/platform-kompis-knowledge-video/staging-lifecycle-live-gates.test.ts",
];
for (const rel of testFiles) {
  const code = runNodeTest(rel);
  if (code !== 0) process.exit(code);
}

const yes = process.env.PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_YES || "";
const execute = process.env.PLATFORM_KOMPIS_VIDEO_STAGING_EXECUTE === "1";
const wantLive = Boolean(yes) || execute;

if (!wantLive) {
  process.exit(runEntry("dry_run"));
}

if (yes !== V4_YES) {
  console.error(
    `BLOCKED LIVE — require exact token ${V4_YES} (V1/V2 revoked, V3 HOLD). Do not print secrets.`,
  );
  process.exit(2);
}
if (!execute) {
  console.error("BLOCKED LIVE — PLATFORM_KOMPIS_VIDEO_STAGING_EXECUTE=1 required");
  process.exit(2);
}

const appOrigin = (process.env.PLATFORM_KOMPIS_VIDEO_STAGING_APP_ORIGIN || "").replace(/\/$/, "");
const bindingRef = process.env.PLATFORM_KOMPIS_VIDEO_STAGING_OBSERVED_PROJECT_REF || "";
const bindingOrigin = (process.env.PLATFORM_KOMPIS_VIDEO_STAGING_OBSERVED_ORIGIN || "").replace(
  /\/$/,
  "",
);
const bindingConfirmed = process.env.PLATFORM_KOMPIS_VIDEO_STAGING_BINDING_AUTHORIZED_READ === "1";

const sessions = {
  platform_admin: process.env.PLATFORM_KOMPIS_VIDEO_SESSION_PLATFORM_ADMIN || "",
  app_same_tenant: process.env.PLATFORM_KOMPIS_VIDEO_SESSION_APP_SAME_TENANT || "",
  growth_partner_own_scope:
    process.env.PLATFORM_KOMPIS_VIDEO_SESSION_GROWTH_PARTNER_OWN_SCOPE || "",
  merchant: process.env.PLATFORM_KOMPIS_VIDEO_SESSION_MERCHANT || "",
  unrelated_tenant: process.env.PLATFORM_KOMPIS_VIDEO_SESSION_UNRELATED_TENANT || "",
};

const missing = Object.entries(sessions)
  .filter(([, v]) => !v)
  .map(([k]) => k);
if (!appOrigin) missing.push("PLATFORM_KOMPIS_VIDEO_STAGING_APP_ORIGIN");
if (bindingRef !== STAGING_REF) {
  missing.push("PLATFORM_KOMPIS_VIDEO_STAGING_OBSERVED_PROJECT_REF=auedugihkduoaikfusqe");
}
if (!bindingOrigin || bindingOrigin !== appOrigin) {
  missing.push("PLATFORM_KOMPIS_VIDEO_STAGING_OBSERVED_ORIGIN_must_match_APP_ORIGIN");
}
if (!bindingConfirmed) missing.push("PLATFORM_KOMPIS_VIDEO_STAGING_BINDING_AUTHORIZED_READ=1");
if (!(process.env.PLATFORM_KOMPIS_VIDEO_STAGING_BINDING_EVIDENCE_SOURCE || "").trim()) {
  missing.push("PLATFORM_KOMPIS_VIDEO_STAGING_BINDING_EVIDENCE_SOURCE");
}
// Sealed allowlist STAGING_KOMPIS_VIDEO_APPROVED_APP_ORIGINS is enforced again in entry/live-gates.

if (missing.length) {
  console.error(
    "BLOCKED LIVE_SESSIONS_OR_BINDING — owner must supply existing authorized sessions, sealed Staging APP origin allowlist, and binding evidence source (never paste secrets in chat):",
  );
  for (const m of missing) console.error(`  - ${m}`);
  process.exit(2);
}

process.exit(runEntry("live"));
