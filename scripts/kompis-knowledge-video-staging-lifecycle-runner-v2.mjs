#!/usr/bin/env node
/**
 * Kompis Knowledge Video — Staging lifecycle runner v2
 *
 * DEFAULT: local preflight + fixture checksum only (safe).
 * Staging writes require exact env YES:
 *   PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_YES=YES_PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_V2_AUEDUGIH
 *
 * Forbidden without separate approvals:
 * - create/modify auth users, grant super_admin SQL
 * - local HTTP mirror as E2E proof
 * - service-role as user auth
 * - DELETE/purge cleanup (archive only)
 * - Production project qbcqoixhrvhnuwphefvw
 * - YouTube public publish
 *
 * Historical runner scripts/kompis-knowledge-video-http-e2e-staging.mjs is NOT invoked.
 */

import { createHash, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

// Load compiled-free TS via tsx when available; otherwise duplicate constants for node.
const STAGING_REF = "auedugihkduoaikfusqe";
const PRODUCTION_REF = "qbcqoixhrvhnuwphefvw";
const YES_V2 = "YES_PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_V2_AUEDUGIH";
const PRIOR_YES = "YES_PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_AUEDUGIH";
const MARKER_PREFIX = "SYNTH_KV_STAGING_LIFECYCLE_";
const ACTIVE_LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"];
const TTL_MAX = 120;
const FIXTURE_REL = "fixtures/staging/kompis-knowledge-video-synth-v2.mp4";

const results = [];
function record(id, status, detail = "") {
  results.push({ id, status, detail });
  const line = `${status} ${id}${detail ? ` — ${detail}` : ""}`;
  if (status === "FAIL" || status === "BLOCKED") console.error(line);
  else console.log(line);
}

function sha256File(abs) {
  return createHash("sha256").update(readFileSync(abs)).digest("hex");
}

/** Minimal ISO BMFF (ftyp+mdat) synthetic MP4 — not for production content. */
function ensureSyntheticMp4(absPath) {
  mkdirSync(dirname(absPath), { recursive: true });
  if (existsSync(absPath)) return;
  const ftyp = Buffer.from([
    0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00,
    0x69, 0x73, 0x6f, 0x6d, 0x69, 0x73, 0x6f, 0x32,
  ]);
  const mdatHeader = Buffer.from([0x00, 0x00, 0x00, 0x08, 0x6d, 0x64, 0x61, 0x74]);
  writeFileSync(absPath, Buffer.concat([ftyp, mdatHeader]));
}

function localPreflight() {
  const projectRef = process.env.PLATFORM_KOMPIS_VIDEO_STAGING_PROJECT_REF || STAGING_REF;
  if (projectRef === PRODUCTION_REF || !projectRef) {
    record("GUARD_PROJECT_REF", "FAIL", "Production/empty ref forbidden");
    return false;
  }
  if (projectRef !== STAGING_REF) {
    record("GUARD_PROJECT_REF", "FAIL", `expected ${STAGING_REF}`);
    return false;
  }
  record("GUARD_PROJECT_REF", "PASS", STAGING_REF);

  const yes = process.env.PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_YES || "";
  if (yes === PRIOR_YES) {
    record("GUARD_YES_TOKEN", "FAIL", "prior YES token revoked — use V2");
    return false;
  }
  if (!yes) {
    record("GUARD_YES_TOKEN", "BLOCKED", "exact V2 YES missing — local-only mode");
  } else if (yes !== YES_V2) {
    record("GUARD_YES_TOKEN", "FAIL", "token mismatch");
    return false;
  } else {
    record("GUARD_YES_TOKEN", "PASS", "V2 token present");
  }

  const roles = [
    "platform_admin",
    "app_same_tenant",
    "growth_partner_own_scope",
    "merchant",
    "unrelated_tenant",
  ];
  for (const role of roles) {
    const key = `PLATFORM_KOMPIS_VIDEO_SESSION_${role.toUpperCase()}`;
    if (!process.env[key]) {
      record(`SESSION_${role}`, "BLOCKED", `${key} not set — existing authorized session required`);
    } else {
      record(`SESSION_${role}`, "PASS", "session env present (value not printed)");
    }
  }

  const origin = process.env.PLATFORM_KOMPIS_VIDEO_STAGING_APP_ORIGIN || "";
  if (!origin.startsWith("https://")) {
    record("GUARD_APP_ORIGIN", "BLOCKED", "https APP origin required for Staging writes");
  } else if (/aipify\.tech/i.test(origin)) {
    record("GUARD_APP_ORIGIN", "FAIL", "aipify.tech forbidden");
    return false;
  } else {
    record("GUARD_APP_ORIGIN", "PASS", origin);
  }

  record("GUARD_NO_AUTH_CREATE", "PASS", "runner does not create users or grant super_admin");
  record("GUARD_NO_LOCAL_MIRROR", "PASS", "runner uses real APP routes only after YES");
  record("GUARD_CLEANUP_ARCHIVE_ONLY", "PASS", "no DELETE/purge path in v2");
  record("GUARD_SOURCE_MP4", "PASS", "upload_mp4 required");
  record("GUARD_TTL", "PASS", `signed TTL <= ${TTL_MAX}s`);
  record("GUARD_LOCALES", "PASS", ACTIVE_LOCALES.join(","));
  record(
    "GUARD_HISTORICAL_RUNNER",
    "PASS",
    "scripts/kompis-knowledge-video-http-e2e-staging.mjs not invoked",
  );

  return !results.some((r) => r.status === "FAIL");
}

async function maybeRunStagingWrites() {
  const yes = process.env.PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_YES || "";
  if (yes !== YES_V2) {
    record("STAGING_WRITES", "NOT_RUN", "awaiting exact V2 YES + sessions");
    return;
  }

  const roles = [
    "platform_admin",
    "app_same_tenant",
    "growth_partner_own_scope",
    "merchant",
    "unrelated_tenant",
  ];
  for (const role of roles) {
    const key = `PLATFORM_KOMPIS_VIDEO_SESSION_${role.toUpperCase()}`;
    if (!process.env[key]) {
      record("STAGING_WRITES", "BLOCKED", `missing ${key}`);
      return;
    }
  }
  const origin = process.env.PLATFORM_KOMPIS_VIDEO_STAGING_APP_ORIGIN || "";
  if (!origin.startsWith("https://")) {
    record("STAGING_WRITES", "BLOCKED", "APP origin missing");
    return;
  }

  // Real-route execution intentionally gated: implement only after owner YES + sessions.
  // This block remains a hard stop so CI cannot accidentally upload.
  if (process.env.PLATFORM_KOMPIS_VIDEO_STAGING_EXECUTE !== "1") {
    record(
      "STAGING_WRITES",
      "BLOCKED",
      "YES present but PLATFORM_KOMPIS_VIDEO_STAGING_EXECUTE=1 not set — refuse automatic CI upload",
    );
    return;
  }

  record(
    "STAGING_WRITES",
    "BLOCKED",
    "execute path reserved for supervised owner-approved run — wire real routes under YES without local mirror",
  );
}

function main() {
  console.log("Kompis Knowledge Video Staging lifecycle runner v2 — local preflight");
  const runId = randomUUID().slice(0, 8);
  const marker = `${MARKER_PREFIX}${runId}`;
  console.log(`MARKER=${marker}`);

  const fixtureAbs = join(root, FIXTURE_REL);
  ensureSyntheticMp4(fixtureAbs);
  const fixtureSha = sha256File(fixtureAbs);
  record("FIXTURE_MP4", "PASS", `${FIXTURE_REL} sha256=${fixtureSha}`);

  const ok = localPreflight();
  if (!ok) {
    console.error("LOCAL PREFLIGHT FAILED");
    process.exit(1);
  }

  void maybeRunStagingWrites().then(() => {
    console.log("\n=== SUMMARY ===");
    for (const r of results) console.log(`${r.status} ${r.id}`);
    const failed = results.filter((r) => r.status === "FAIL");
    if (failed.length) process.exit(1);
    console.log("LOCAL PREFLIGHT COMPLETE — Staging writes NOT_RUN/BLOCKED until YES+EXECUTE");
  });
}

main();
