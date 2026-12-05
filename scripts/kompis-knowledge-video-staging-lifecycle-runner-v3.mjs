#!/usr/bin/env node
/**
 * V3 Staging lifecycle runner CLI — default dry-run (no network writes).
 * Live path requires:
 *   PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_YES=YES_PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_V3_AUEDUGIH
 *   PLATFORM_KOMPIS_VIDEO_STAGING_EXECUTE=1
 *   distinct session env vars + APP origin + backend binding evidence
 * Does not invoke historical or V2 runners. Does not regenerate fixtures.
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const fixtureRel = "fixtures/staging/kompis-knowledge-video-synth-v3.mp4";
const fixtureAbs = join(root, fixtureRel);
/** Sealed expected hash — fail closed on mismatch; do not regenerate. */
const EXPECTED_FIXTURE_SHA256 =
  "0d2743ce2a0b82f5dd6a3bb248fbf8d7632215699f24f431c787087921bbe870";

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

const result = spawnSync(
  "npx",
  ["--yes", "tsx", "--test", "lib/platform-kompis-knowledge-video/staging-lifecycle-execution-v3.test.ts"],
  { cwd: root, stdio: "inherit", env: process.env },
);
if (result.status !== 0) process.exit(result.status ?? 1);

const yes = process.env.PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_YES || "";
const execute = process.env.PLATFORM_KOMPIS_VIDEO_STAGING_EXECUTE === "1";
if (yes || execute) {
  console.error(
    "BLOCKED LIVE_WRITES — V3 YES present or EXECUTE set, but this CLI refuses Staging writes until a supervised owner-approved live harness wiring is explicitly completed under the sealed V3 pack. Local contract tests already PASS.",
  );
  process.exit(2);
}

console.log("PASS V3_LOCAL_DRY_RUN_CONTRACTS — no Staging writes performed");
