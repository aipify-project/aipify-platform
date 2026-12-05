#!/usr/bin/env node
/**
 * Owner YES: YES EMAIL_STUDIO_PERSISTENCE_V1 PRODUCTION
 *   770dde229ffe82b8f122e2696019e940f567f9af86b69281eb0bc82510b12ed0
 * Target: qbcqoixhrvhnuwphefvw ONLY
 * Does NOT apply Staging RPCs. Does NOT send email.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "../..");
const PRODUCTION = "qbcqoixhrvhnuwphefvw";
const STAGING = "auedugihkduoaikfusqe";
const FORWARD =
  "supabase/migrations/candidates/20261205120000_email_studio_tenant_template_versions_v1.sql";
const ROLLBACK =
  "supabase/migrations/candidates/20261205120000_email_studio_tenant_template_versions_v1.rollback.sql";
const EXPECT = "770dde229ffe82b8f122e2696019e940f567f9af86b69281eb0bc82510b12ed0";
const ROLLBACK_EXPECT = "fe7a3f4097a6fb14f66649514654f972c352041b10b0e1c8acb2741e27aff957";
const ARTIFACT = "3e151728ee0d15a613d8812476c46022342b9f7b";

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
  if (ref !== PRODUCTION) throw new Error(`Refusing non-production project ${ref}`);
  if (ref === STAGING) throw new Error("Staging forbidden in production apply script");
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
if (forwardSha !== EXPECT) throw new Error(`Forward SHA mismatch: ${forwardSha}`);
if (rollbackSha !== ROLLBACK_EXPECT) throw new Error(`Rollback SHA mismatch: ${rollbackSha}`);

const artifactSha = createHash("sha256")
  .update(execSync(`git show ${ARTIFACT}:${FORWARD}`, { cwd: ROOT, encoding: "buffer" }))
  .digest("hex");
if (artifactSha !== EXPECT) throw new Error(`Artifact blob SHA mismatch: ${artifactSha}`);

console.log("PREFLIGHT_PASS sha256 + artifact blob + target=production");

const existing = await execSql(
  PRODUCTION,
  `select to_regclass('public.email_studio_template_versions') is not null as exists`,
);
const existsRow = Array.isArray(existing) ? existing[0] : existing;
if (existsRow?.exists === true) {
  console.log("TABLE_ALREADY_PRESENT — skipping DDL, running postflight only");
} else {
  const sql = fs.readFileSync(path.join(ROOT, FORWARD), "utf8");
  await execSql(PRODUCTION, sql);
  console.log("APPLIED sealed persistence SQL");
  try {
    await execSql(PRODUCTION, "NOTIFY pgrst, 'reload schema';");
  } catch {
    console.log("NOTIFY best-effort skipped");
  }
}

const postflight = await execSql(
  PRODUCTION,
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
  token: "YES EMAIL_STUDIO_PERSISTENCE_V1 PRODUCTION",
  target: PRODUCTION,
  forward: FORWARD,
  forwardSha: EXPECT,
  rollbackSha: ROLLBACK_EXPECT,
  artifactCommit: ARTIFACT,
  appliedAt: new Date().toISOString(),
  postflight: row,
  status: "PASS",
};
fs.mkdirSync(path.join(ROOT, "scripts/production"), { recursive: true });
fs.writeFileSync(
  path.join(ROOT, "scripts/production/email-studio-persistence-v1-production-apply-last.json"),
  JSON.stringify(out, null, 2) + "\n",
);
console.log("POSTFLIGHT_PASS");
