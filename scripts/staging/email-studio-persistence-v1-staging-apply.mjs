#!/usr/bin/env node
/**
 * Owner YES: YES EMAIL_STUDIO_PERSISTENCE_V1 STAGING
 *   770dde229ffe82b8f122e2696019e940f567f9af86b69281eb0bc82510b12ed0
 * Target: auedugihkduoaikfusqe ONLY · Production FORBIDDEN
 * Artifact commit: 3e151728ee0d15a613d8812476c46022342b9f7b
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
  "supabase/migrations/candidates/20261205120000_email_studio_tenant_template_versions_v1.sql";
const ROLLBACK =
  "supabase/migrations/candidates/20261205120000_email_studio_tenant_template_versions_v1.rollback.sql";
const EXPECT = "770dde229ffe82b8f122e2696019e940f567f9af86b69281eb0bc82510b12ed0";
const ROLLBACK_EXPECT = "fe7a3f4097a6fb14f66649514654f972c352041b10b0e1c8acb2741e27aff957";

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
console.log("PREFLIGHT_PASS sha256 + target=staging");

const sql = fs.readFileSync(path.join(ROOT, FORWARD), "utf8");
await execSql(STAGING, sql);
console.log("APPLIED sealed persistence SQL");

try {
  await execSql(STAGING, "NOTIFY pgrst, 'reload schema';");
} catch {
  console.log("NOTIFY best-effort skipped");
}

const postflight = await execSql(
  STAGING,
  `
  select
    to_regclass('public.email_studio_template_versions') is not null as table_ok,
    (
      select count(*)::int
      from pg_indexes
      where schemaname = 'public'
        and indexname in (
          'email_studio_template_versions_one_active_uidx',
          'email_studio_template_versions_one_draft_uidx',
          'email_studio_template_versions_org_idx'
        )
    ) as index_count,
    (
      select coalesce(bool_and(c.relrowsecurity), false)
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname = 'email_studio_template_versions'
    ) as rls_enabled_or_null,
    has_table_privilege('anon', 'public.email_studio_template_versions', 'select') as anon_select,
    has_table_privilege('authenticated', 'public.email_studio_template_versions', 'select') as auth_select,
    has_table_privilege('service_role', 'public.email_studio_template_versions', 'select') as service_select
  `,
);

const row = Array.isArray(postflight) ? postflight[0] : postflight;
console.log("POSTFLIGHT", JSON.stringify(row, null, 2));

if (!row?.table_ok) throw new Error("POSTFLIGHT FAIL: table missing");
if (Number(row.index_count) < 3) throw new Error("POSTFLIGHT FAIL: indexes incomplete");
if (row.anon_select === true) throw new Error("POSTFLIGHT FAIL: anon can select");
if (row.auth_select === true) throw new Error("POSTFLIGHT FAIL: authenticated can select");
if (row.service_select !== true) throw new Error("POSTFLIGHT FAIL: service_role cannot select");

const out = {
  token: "YES EMAIL_STUDIO_PERSISTENCE_V1 STAGING",
  target: STAGING,
  forward: FORWARD,
  forwardSha: EXPECT,
  rollback: ROLLBACK,
  rollbackSha: ROLLBACK_EXPECT,
  artifactCommit: "3e151728ee0d15a613d8812476c46022342b9f7b",
  appliedAt: new Date().toISOString(),
  postflight: row,
  status: "PASS",
};
fs.writeFileSync(
  path.join(ROOT, "scripts/staging/email-studio-persistence-v1-staging-apply-last.json"),
  JSON.stringify(out, null, 2) + "\n",
);
console.log("POSTFLIGHT_PASS");
