#!/usr/bin/env node
/**
 * Owner YES: YES EMAIL_STUDIO_CORE_RPCS_V1 STAGING
 *   f0ecb9ea99f226dbb2cd01153a9265db8e726c514125994a19bd428e496585ec
 * Target: auedugihkduoaikfusqe ONLY · Production RPC apply FORBIDDEN
 * Does NOT replay Staging persistence table SQL.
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
if (forwardSha !== EXPECT) throw new Error(`Forward SHA mismatch: ${forwardSha}`);
if (rollbackSha !== ROLLBACK_EXPECT) throw new Error(`Rollback SHA mismatch: ${rollbackSha}`);

const artifactSha = createHash("sha256")
  .update(execSync(`git show ${ARTIFACT}:${FORWARD}`, { cwd: ROOT, encoding: "buffer" }))
  .digest("hex");
if (artifactSha !== EXPECT) throw new Error(`Artifact blob SHA mismatch: ${artifactSha}`);

const table = await execSql(
  STAGING,
  `select to_regclass('public.email_studio_template_versions') is not null as table_ok`,
);
const tableRow = Array.isArray(table) ? table[0] : table;
if (!tableRow?.table_ok) throw new Error("PREFLIGHT FAIL: persistence table missing on Staging");

console.log("PREFLIGHT_PASS sha256 + artifact + table present + target=staging");

const sql = fs.readFileSync(path.join(ROOT, FORWARD), "utf8");
await execSql(STAGING, sql);
console.log("APPLIED Staging Core RPCs");
try {
  await execSql(STAGING, "NOTIFY pgrst, 'reload schema';");
} catch {
  console.log("NOTIFY best-effort skipped");
}

const postflight = await execSql(
  STAGING,
  `
  select
    to_regprocedure('public.get_email_studio_working_version(text,text,uuid)') is not null as get_ok,
    to_regprocedure('public.list_email_studio_version_history(text,text,uuid,int)') is not null as list_ok,
    has_function_privilege('anon', 'public.get_email_studio_working_version(text,text,uuid)', 'execute') as anon_get,
    has_function_privilege('authenticated', 'public.get_email_studio_working_version(text,text,uuid)', 'execute') as auth_get,
    has_function_privilege('service_role', 'public.get_email_studio_working_version(text,text,uuid)', 'execute') as service_get
  `,
);
const row = Array.isArray(postflight) ? postflight[0] : postflight;
console.log("POSTFLIGHT", JSON.stringify(row, null, 2));
if (!row?.get_ok || !row?.list_ok) throw new Error("POSTFLIGHT FAIL: RPC missing");
if (row.anon_get === true) throw new Error("POSTFLIGHT FAIL: anon can execute get");
if (row.auth_get !== true) throw new Error("POSTFLIGHT FAIL: authenticated missing execute");
if (row.service_get !== true) throw new Error("POSTFLIGHT FAIL: service_role missing execute");

const out = {
  token: "YES EMAIL_STUDIO_CORE_RPCS_V1 STAGING",
  target: STAGING,
  forward: FORWARD,
  forwardSha: EXPECT,
  rollbackSha: ROLLBACK_EXPECT,
  artifactCommit: ARTIFACT,
  appliedAt: new Date().toISOString(),
  postflight: row,
  status: "PASS",
};
fs.writeFileSync(
  path.join(ROOT, "scripts/staging/email-studio-core-rpcs-v1-staging-apply-last.json"),
  JSON.stringify(out, null, 2) + "\n",
);
console.log("POSTFLIGHT_PASS");
