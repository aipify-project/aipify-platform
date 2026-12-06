#!/usr/bin/env node
/**
 * Owner YES: YES_STAGING_PUBLIC_CHECKOUT_ACTIVATION_STORE_V1_20261206
 * Target: auedugihkduoaikfusqe ONLY · Production FORBIDDEN
 * Immutable SQL commit: a6d9b03f3c07f05ab2a0e521f7e826124614ba1b
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "../..");
const STAGING = "auedugihkduoaikfusqe";
const PRODUCTION = "qbcqoixhrvhnuwphefvw";
const FORWARD =
  "docs/platform/sql-candidates/20261206013000_public_checkout_activation_store_v1.sql";
const ROLLBACK =
  "docs/platform/sql-candidates/20261206013000_public_checkout_activation_store_v1_rollback.sql";
const EXPECT = "0777fa3b868378de10dcf93baf09ef80dca98c7ff298d4aedaf5f383db98bf32";
const ROLLBACK_EXPECT = "134ac9a460a9b8703229e0f62300085af713e52978b058b9d54288d12be757ef";
const ARTIFACT_COMMIT = "a6d9b03f3c07f05ab2a0e521f7e826124614ba1b";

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

function shaFile(rel) {
  return createHash("sha256").update(fs.readFileSync(path.join(ROOT, rel))).digest("hex");
}

async function execSql(ref, query) {
  if (ref !== STAGING) throw new Error(`Refusing non-staging project ${ref}`);
  if (ref === PRODUCTION) throw new Error("Production forbidden");
  const token = getToken();
  if (!token) throw new Error("Missing SUPABASE_ACCESS_TOKEN / CLI token");
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`SQL HTTP ${res.status}: ${text.slice(0, 2500)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const forwardSha = shaFile(FORWARD);
const rollbackSha = shaFile(ROLLBACK);
if (forwardSha !== EXPECT) {
  throw new Error(`Forward SHA mismatch: ${forwardSha} != ${EXPECT}`);
}
if (rollbackSha !== ROLLBACK_EXPECT) {
  throw new Error(`Rollback SHA mismatch: ${rollbackSha} != ${ROLLBACK_EXPECT}`);
}
console.log("PREFLIGHT_PASS sha256 + target=staging + commit=" + ARTIFACT_COMMIT);

const sql = fs.readFileSync(path.join(ROOT, FORWARD), "utf8");
await execSql(STAGING, sql);
console.log("APPLIED public checkout activation store SQL");

try {
  await execSql(STAGING, "NOTIFY pgrst, 'reload schema';");
} catch {
  console.log("NOTIFY best-effort skipped");
}

const postflight = await execSql(
  STAGING,
  `
  select
    to_regclass('public.public_checkout_purchases') is not null as purchases_ok,
    to_regclass('public.public_checkout_activation_tokens') is not null as tokens_ok,
    (
      select count(*)::int from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname in (
          'record_public_checkout_payment_verified',
          'issue_public_checkout_activation_token',
          'consume_public_checkout_activation_token'
        )
    ) as rpc_count,
    has_table_privilege('anon', 'public.public_checkout_purchases', 'select') as anon_purchases_select,
    has_table_privilege('authenticated', 'public.public_checkout_purchases', 'select') as auth_purchases_select,
    has_table_privilege('service_role', 'public.public_checkout_purchases', 'select') as service_purchases_select,
    has_table_privilege('anon', 'public.public_checkout_activation_tokens', 'select') as anon_tokens_select,
    has_table_privilege('authenticated', 'public.public_checkout_activation_tokens', 'select') as auth_tokens_select,
    has_table_privilege('service_role', 'public.public_checkout_activation_tokens', 'select') as service_tokens_select,
    (
      select coalesce(bool_and(c.relrowsecurity), false)
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname in ('public_checkout_purchases', 'public_checkout_activation_tokens')
    ) as rls_enabled
  `,
);

const row = Array.isArray(postflight) ? postflight[0] : postflight;
console.log("POSTFLIGHT", JSON.stringify(row, null, 2));

if (!row?.purchases_ok || !row?.tokens_ok) throw new Error("POSTFLIGHT FAIL: tables missing");
if (Number(row.rpc_count) < 3) throw new Error("POSTFLIGHT FAIL: RPCs incomplete");
if (row.anon_purchases_select === true || row.anon_tokens_select === true) {
  throw new Error("POSTFLIGHT FAIL: anon can select");
}
if (row.auth_purchases_select === true || row.auth_tokens_select === true) {
  throw new Error("POSTFLIGHT FAIL: authenticated can select");
}
if (row.service_purchases_select !== true || row.service_tokens_select !== true) {
  throw new Error("POSTFLIGHT FAIL: service_role cannot select");
}
if (row.rls_enabled !== true) throw new Error("POSTFLIGHT FAIL: RLS not enabled");

const out = {
  token: "YES_STAGING_PUBLIC_CHECKOUT_ACTIVATION_STORE_V1_20261206",
  target: STAGING,
  forward: FORWARD,
  forwardSha: EXPECT,
  rollback: ROLLBACK,
  rollbackSha: ROLLBACK_EXPECT,
  artifactCommit: ARTIFACT_COMMIT,
  appliedAt: new Date().toISOString(),
  postflight: row,
  status: "PASS",
};
fs.writeFileSync(
  path.join(ROOT, "scripts/staging/public-checkout-activation-store-v1-staging-apply-last.json"),
  JSON.stringify(out, null, 2) + "\n",
);
console.log("POSTFLIGHT_PASS");
