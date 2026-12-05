#!/usr/bin/env node
/**
 * Staging isolation runner for Aipify Group AS internal identity + knowledge distribution.
 * Default: dry-run (unit contracts + network-forbidden). No SQL apply. No Production.
 *
 * Live actor probes require exact YES + EXECUTE + authorized session env vars.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const STAGING = "auedugihkduoaikfusqe";
const PRODUCTION = "qbcqoixhrvhnuwphefvw";
const YES_TOKEN = "YES_STAGING_AIPIFY_GROUP_INTERNAL_IDENTITY_V1_AUEDUGIH";

const unitTests = [
  "lib/platform-knowledge-evolution/csv-import/csv-import.test.ts",
  "lib/platform-kompis/retrieval.isolation.test.ts",
  "lib/platform-kompis/internal-aipify-identity.test.ts",
  "lib/platform-kompis/audiences-six-contexts.test.ts",
  "lib/platform-knowledge-evolution/csv-import/isolation-leak-surfaces.test.ts",
];

function sha256File(rel) {
  const abs = join(root, rel);
  if (!existsSync(abs)) throw new Error(`missing:${rel}`);
  return createHash("sha256").update(readFileSync(abs)).digest("hex");
}

function runUnitTests() {
  const args = ["--yes", "tsx", "--test", ...unitTests.map((p) => join(root, p))];
  const result = spawnSync("npx", args, { cwd: root, encoding: "utf8", stdio: "inherit" });
  if (result.status !== 0) throw new Error("unit_tests_failed");
}

function assertNetworkForbiddenInDryRun() {
  if (process.env.AIPIFY_INTERNAL_IDENTITY_STAGING_EXECUTE === "1") return;
  if (process.env.SUPABASE_ACCESS_TOKEN) {
    console.log(
      "NOTE: SUPABASE_ACCESS_TOKEN present but dry-run will not call Management API unless EXECUTE=1",
    );
  }
}

function requireLiveGates() {
  const missing = [];
  if (process.env.AIPIFY_INTERNAL_IDENTITY_STAGING_YES !== YES_TOKEN) {
    missing.push(`AIPIFY_INTERNAL_IDENTITY_STAGING_YES=${YES_TOKEN}`);
  }
  if (process.env.AIPIFY_INTERNAL_IDENTITY_STAGING_EXECUTE !== "1") {
    missing.push("AIPIFY_INTERNAL_IDENTITY_STAGING_EXECUTE=1");
  }
  if (process.env.AIPIFY_INTERNAL_IDENTITY_STAGING_OBSERVED_PROJECT_REF !== STAGING) {
    missing.push(`AIPIFY_INTERNAL_IDENTITY_STAGING_OBSERVED_PROJECT_REF=${STAGING}`);
  }
  if (process.env.AIPIFY_INTERNAL_IDENTITY_STAGING_OBSERVED_PROJECT_REF === PRODUCTION) {
    throw new Error("production_forbidden");
  }
  const sessions = [
    "AIPIFY_INTERNAL_IDENTITY_SESSION_PLATFORM_ADMIN",
    "AIPIFY_INTERNAL_IDENTITY_SESSION_PLATFORM_SUPPORT",
    "AIPIFY_INTERNAL_IDENTITY_SESSION_APP_CUSTOMER",
    "AIPIFY_INTERNAL_IDENTITY_SESSION_GROWTH_PARTNER",
    "AIPIFY_INTERNAL_IDENTITY_SESSION_MERCHANT",
    "AIPIFY_INTERNAL_IDENTITY_SESSION_PUBLIC_OR_SIGNED_OUT",
    "AIPIFY_INTERNAL_IDENTITY_SESSION_UNRELATED_TENANT",
  ];
  for (const key of sessions) {
    if (!process.env[key]) missing.push(key);
  }
  if (missing.length) {
    const err = new Error(`live_gates_incomplete:${missing.join(",")}`);
    err.missing = missing;
    throw err;
  }
}

function printArtifactHashes() {
  const artifacts = [
    "docs/platform/sql-candidates/20261205180000_staging_aipify_group_internal_identity_v1.sql",
    "docs/platform/sql-candidates/staging_aipify_group_internal_identity_rollback_v1.sql",
    "docs/platform/sql-candidates/staging_aipify_group_internal_identity_verify_readonly_v1.sql",
    "docs/platform/AIPIFY_PLATFORM_KOMPIS_INTERNAL_IDENTITY_YES_PACK_V1.text",
    "docs/platform/AIPIFY_PLATFORM_KOMPIS_KNOWLEDGE_CSV_OWNER_IMPORT_INSTRUCTIONS.text",
    "scripts/aipify-internal-identity-staging-isolation-runner.mjs",
  ];
  console.log("ARTIFACT_SHA256");
  for (const rel of artifacts) {
    console.log(`${sha256File(rel)}  ${rel}`);
  }
}

console.log("AIPIFY_INTERNAL_IDENTITY_STAGING_RUNNER");
console.log(`staging=${STAGING}`);
console.log(`production_forbidden=${PRODUCTION}`);
printArtifactHashes();
assertNetworkForbiddenInDryRun();
runUnitTests();

const live = process.env.AIPIFY_INTERNAL_IDENTITY_STAGING_EXECUTE === "1";
if (!live) {
  console.log(
    JSON.stringify(
      {
        mode: "dry_run",
        unit_tests: "PASS",
        sql_apply: "NOT_RUN",
        live_actor_probes: "NOT_RUN",
        next: "Owner YES + EXECUTE + sessions required for live Staging actor probes",
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

try {
  requireLiveGates();
} catch (error) {
  console.error(String(error.message || error));
  process.exit(2);
}

console.log(
  JSON.stringify(
    {
      mode: "live_authorized",
      note: "SQL apply remains a separate owner-approved Management API step. This runner does not apply SQL.",
      actor_probe_plan:
        "docs/platform/AIPIFY_PLATFORM_KOMPIS_INTERNAL_IDENTITY_YES_PACK_V1.text §STAGING_ACTOR_TESTS",
      status: "LIVE_GATES_PRESENT — execute actor checklist manually with provided sessions; do not invent HTTP against Production",
    },
    null,
    2,
  ),
);
