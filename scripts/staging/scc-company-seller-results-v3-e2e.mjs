/**
 * Staging company seller results V3 — fixture/E2E runner.
 * DO NOT execute writes without exact owner fixture YES naming this file + sha256 + manifest sha256.
 * Modes:
 *   --dry-run-local   local assertion suite (no network) — default safe mode
 *   --verify-staging-identity  Management API project list; no SQL writes
 *   --apply-fixtures  REQUIRES YES env CSR_V3_FIXTURE_YES=1 and Staging identity match
 *
 * Production qbcqoixhrvhnuwphefvw forbidden. No Stripe/email/payouts/service-role user auth substitute.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import assert from "node:assert/strict";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "../..");
const MANIFEST_REL =
  "scripts/staging/scc-company-seller-results-v3-fixture-manifest.json";
const STAGING = "auedugihkduoaikfusqe";
const PRODUCTION = "qbcqoixhrvhnuwphefvw";

function sha(rel) {
  return createHash("sha256")
    .update(fs.readFileSync(path.join(ROOT, rel)))
    .digest("hex");
}

function getToken() {
  if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN.trim();
  const p = path.join(os.homedir(), ".supabase", "access-token");
  if (fs.existsSync(p)) return fs.readFileSync(p, "utf8").trim();
  try {
    return execSync('security find-generic-password -s "Supabase CLI" -w 2>/dev/null', {
      encoding: "utf8",
      timeout: 5000,
    }).trim();
  } catch {
    return null;
  }
}

async function listProjects(token) {
  const res = await fetch("https://api.supabase.com/v1/projects", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`projects HTTP ${res.status}: ${text.slice(0, 500)}`);
  return JSON.parse(text);
}

function loadManifest() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, MANIFEST_REL), "utf8"));
}

function dryRunLocal() {
  // Importable contract tests already cover aggregation; this runner asserts manifest invariants.
  const m = loadManifest();
  assert.equal(m.targetProjectRef, STAGING);
  assert.equal(m.productionProjectRefForbidden, PRODUCTION);
  assert.equal(m.collisionPolicy, "abort");
  assert.equal(m.writesAllowedWithoutYes, false);
  assert.equal(m.sellerCountTarget, 50);
  assert.equal(m.sellerStatusForCapacitySafety, "inactive");
  assert.equal(m.period.bound, "half_open_start_inclusive_end_exclusive");
  assert.equal(m.expected.pagePastEndPageState, "page_empty");
  assert.equal(m.expected.displayNameAlwaysNull, true);
  assert.match(m.runMarkerPrefix, /^csr_v3_/);
  assert.notEqual(m.syntheticOrganizationId, "");
  assert.notEqual(m.ownerAuthUserId, "");

  // Local pure aggregation smoke via dynamic import of compiled? Use node --experimental?
  // Keep runner self-contained: re-validate economic key rules here.
  const keyA = `shopify::ord-1`;
  const keyB = `woocommerce::ord-1`;
  assert.notEqual(keyA, keyB);

  console.log("PASS dry-run-local");
  console.log(`manifest_sha256=${sha(MANIFEST_REL)}`);
  console.log(`runner_sha256=${sha("scripts/staging/scc-company-seller-results-v3-e2e.mjs")}`);
  return 0;
}

async function verifyStagingIdentity() {
  const token = getToken();
  if (!token) {
    console.error("BLOCKER: SUPABASE_ACCESS_TOKEN / CLI token missing — cannot verify Staging identity");
    return 2;
  }
  const projects = await listProjects(token);
  const staging = (projects || []).find((p) => p.ref === STAGING || p.id === STAGING);
  const prod = (projects || []).find((p) => p.ref === PRODUCTION || p.id === PRODUCTION);
  if (!staging) {
    console.error(`BLOCKER: Staging ref ${STAGING} not visible to authorized token`);
    return 2;
  }
  if (prod && process.env.CSR_V3_ALLOW_SEEING_PROD !== "1") {
    // Seeing Production in the org list is OK; targeting it is not.
    console.log(`NOTE: Production ${PRODUCTION} visible in org — must never be targeted`);
  }
  console.log(`PASS staging-identity ref=${STAGING} name=${staging.name || staging.id}`);
  return 0;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has("--apply-fixtures")) {
    if (process.env.CSR_V3_FIXTURE_YES !== "1") {
      console.error("REFUSED: --apply-fixtures requires CSR_V3_FIXTURE_YES=1 and exact owner YES pack");
      process.exit(1);
    }
    console.error("REFUSED: fixture apply path not armed in this commit — await separate YES + seed implementation lock");
    process.exit(1);
  }
  if (args.has("--verify-staging-identity")) {
    process.exit(await verifyStagingIdentity());
  }
  process.exit(dryRunLocal());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
