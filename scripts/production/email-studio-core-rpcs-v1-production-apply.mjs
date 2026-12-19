#!/usr/bin/env node
/**
 * Owner YES: YES EMAIL_STUDIO_CORE_RPCS_V1 PRODUCTION
 *   f0ecb9ea99f226dbb2cd01153a9265db8e726c514125994a19bd428e496585ec
 * Target: qbcqoixhrvhnuwphefvw ONLY
 * No Lane A/B replay · no email · no fixtures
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
const FORWARD = "supabase/migrations/candidates/20261205133000_email_studio_core_rpcs_v1.sql";
const ROLLBACK =
  "supabase/migrations/candidates/20261205133000_email_studio_core_rpcs_v1.rollback.sql";
const EXPECT = "f0ecb9ea99f226dbb2cd01153a9265db8e726c514125994a19bd428e496585ec";
const ROLLBACK_EXPECT = "fcb17537c597d632f0bb9b05b21458f64da2771d0510e6d076ef90e0131dc896";
const ARTIFACT = "de7608a65755c9d7408d5fa06f539416a15681d9";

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
  if (ref !== PRODUCTION) throw new Error(`Refusing non-production ${ref}`);
  if (ref === STAGING) throw new Error("Staging forbidden in production RPC apply");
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

const table = await execSql(
  PRODUCTION,
  `select to_regclass('public.email_studio_template_versions') is not null as table_ok`,
);
const tableRow = Array.isArray(table) ? table[0] : table;
if (!tableRow?.table_ok) throw new Error("PREFLIGHT FAIL: persistence table missing on Production");

console.log("PREFLIGHT_PASS sha256 + artifact + table present + target=production");

const sql = fs.readFileSync(path.join(ROOT, FORWARD), "utf8");
await execSql(PRODUCTION, sql);
console.log("APPLIED Production Core RPCs");
try {
  await execSql(PRODUCTION, "NOTIFY pgrst, 'reload schema';");
} catch {
  console.log("NOTIFY best-effort skipped");
}

const postflight = await execSql(
  PRODUCTION,
  `
  select
    to_regprocedure('public.get_email_studio_working_version(text,text,uuid)') is not null as get_ok,
    to_regprocedure('public.list_email_studio_version_history(text,text,uuid,int)') is not null as list_ok,
    has_function_privilege('anon', 'public.get_email_studio_working_version(text,text,uuid)', 'execute') as anon_get,
    has_function_privilege('authenticated', 'public.get_email_studio_working_version(text,text,uuid)', 'execute') as auth_get,
    has_function_privilege('service_role', 'public.get_email_studio_working_version(text,text,uuid)', 'execute') as service_get,
    has_function_privilege('anon', 'public.list_email_studio_version_history(text,text,uuid,int)', 'execute') as anon_list,
    has_function_privilege('authenticated', 'public.list_email_studio_version_history(text,text,uuid,int)', 'execute') as auth_list,
    has_function_privilege('service_role', 'public.list_email_studio_version_history(text,text,uuid,int)', 'execute') as service_list
  `,
);
const row = Array.isArray(postflight) ? postflight[0] : postflight;
console.log("POSTFLIGHT", JSON.stringify(row, null, 2));
if (!row?.get_ok || !row?.list_ok) throw new Error("POSTFLIGHT FAIL: RPC missing");
if (row.anon_get === true || row.anon_list === true) throw new Error("POSTFLIGHT FAIL: anon execute allowed");
if (row.auth_get !== true || row.auth_list !== true) throw new Error("POSTFLIGHT FAIL: authenticated execute missing");
if (row.service_get !== true || row.service_list !== true) {
  throw new Error("POSTFLIGHT FAIL: service_role execute missing");
}

// Tenant scope: without auth.uid(), RPC must fail closed.
// Staging returns jsonb {ok:false,reason:organization_context_required};
// Production _presence_tenant_for_auth may RAISE Unauthorized — also fail-closed.
let tenantScope = null;
try {
  const scoped = await execSql(
    PRODUCTION,
    `select public.get_email_studio_working_version('partner_application_approved', 'en', null) as payload`,
  );
  const scopedRow = Array.isArray(scoped) ? scoped[0] : scoped;
  const payload =
    typeof scopedRow?.payload === "string" ? JSON.parse(scopedRow.payload) : scopedRow?.payload;
  if (!payload || payload.ok !== false || payload.reason !== "organization_context_required") {
    throw new Error(`unexpected payload ${JSON.stringify(payload)}`);
  }
  tenantScope = { mode: "json_reason", payload };
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (!/Unauthorized|organization_context_required|P0001/i.test(message)) {
    throw error;
  }
  tenantScope = { mode: "raise_unauthorized", detail: "fail_closed_without_auth" };
}
console.log("TENANT_SCOPE_FAIL_CLOSED_PASS", JSON.stringify(tenantScope));

// Preserve template ownership + footer contract markers on existing table (no fixtures)
const preserve = await execSql(
  PRODUCTION,
  `
  select
    to_regclass('public.email_studio_template_versions') is not null as table_ok,
    (
      select count(*)::int from information_schema.columns
      where table_schema='public' and table_name='email_studio_template_versions'
        and column_name in ('template_key','based_on_original_key','sender_display_name','sections')
    ) as ownership_cols
  `,
);
const preserveRow = Array.isArray(preserve) ? preserve[0] : preserve;
if (!preserveRow?.table_ok || Number(preserveRow.ownership_cols) < 4) {
  throw new Error("POSTFLIGHT FAIL: ownership columns missing");
}
console.log("OWNERSHIP_COLUMNS_PASS", JSON.stringify(preserveRow));

const out = {
  token: "YES EMAIL_STUDIO_CORE_RPCS_V1 PRODUCTION",
  target: PRODUCTION,
  forward: FORWARD,
  forwardSha: EXPECT,
  rollbackSha: ROLLBACK_EXPECT,
  artifactCommit: ARTIFACT,
  appliedAt: new Date().toISOString(),
  postflight: row,
  tenantScope,
  ownership: preserveRow,
  status: "PASS",
};
fs.mkdirSync(path.join(ROOT, "scripts/production"), { recursive: true });
fs.writeFileSync(
  path.join(ROOT, "scripts/production/email-studio-core-rpcs-v1-production-apply-last.json"),
  JSON.stringify(out, null, 2) + "\n",
);
console.log("POSTFLIGHT_PASS");
