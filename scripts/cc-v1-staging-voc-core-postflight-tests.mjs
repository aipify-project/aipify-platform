#!/usr/bin/env node
/**
 * Staging VOC Core postflight tests (executable after YES_APPLY_STAGING_VOC_FEEDBACK_CORE_SYNC).
 * Does NOT apply SQL. Does NOT send email/push. Uses synthetic markers only when APPLY_TESTS=1.
 *
 * Usage:
 *   node scripts/cc-v1-staging-voc-core-postflight-tests.mjs           # static sealed-file checks
 *   APPLY_TESTS=1 node scripts/cc-v1-staging-voc-core-postflight-tests.mjs  # Staging RO/prosrc + optional synth
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";

const STAGING = "auedugihkduoaikfusqe";
const EXPECT = {
  base: null, // filled from YES pack at runtime by hashing files
};

function sha(p) {
  return createHash("sha256").update(fs.readFileSync(p)).digest("hex");
}
function getToken() {
  if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN.trim();
  const p = path.join(os.homedir(), ".supabase", "access-token");
  if (fs.existsSync(p)) return fs.readFileSync(p, "utf8").trim();
  return execSync('security find-generic-password -s "Supabase CLI" -w 2>/dev/null', {
    encoding: "utf8",
    timeout: 5000,
  }).trim();
}
async function sql(token, query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${STAGING}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(text.slice(0, 2000));
  return JSON.parse(text);
}
function first(rows) {
  return Array.isArray(rows) ? rows[0] : rows;
}

const base = "docs/platform/sql-candidates/staging_voc_feedback_core_sync_base_v1.sql";
const align = "docs/platform/sql-candidates/staging_voc_feedback_core_sync_company_align_v1.sql";
const rb = "docs/platform/sql-candidates/staging_voc_feedback_core_sync_rollback_v1.sql";
const baseBody = fs.readFileSync(base, "utf8");
const rbBody = fs.readFileSync(rb, "utf8");

const staticChecks = {
  sha_base: sha(base),
  sha_align: sha(align),
  sha_rollback: sha(rb),
  no_fabricated_greatest: !baseBody.includes("greatest(v_onboarding_count, 17)"),
  no_demo_initiative_insert: !/insert into public\.voc_product_initiatives[\s\S]*Onboarding improvement/i.test(baseBody),
  insights_read_only_flag: baseBody.includes("auto_initiative_insert"),
  notify_pending: baseBody.includes("customer_notify_pending"),
  notify_failed: baseBody.includes("customer_notify_failed"),
  helper_revoke: baseBody.includes("revoke all on function public._voc273_build_feedback_row"),
  rollback_no_drop_table: !/^\s*drop\s+table\b/im.test(rbBody),
  rollback_preserves_history: /preserv/i.test(rbBody) || /retained/i.test(rbBody),
};

console.log(JSON.stringify({ static: staticChecks }, null, 2));
const staticFail = Object.entries(staticChecks).filter(([k, v]) => k.startsWith("sha_") ? false : v !== true);
if (staticFail.length) {
  console.error("STATIC_FAIL", staticFail);
  process.exit(2);
}
console.log("STATIC_PASS");

if (process.env.APPLY_TESTS !== "1") {
  console.log("SKIP live Staging tests (set APPLY_TESTS=1 after SQL apply YES)");
  process.exit(0);
}

const token = getToken();
const live = first(
  await sql(
    token,
    `select jsonb_build_object(
      'insights_prosrc', (select prosrc from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='get_voc_global_insights' limit 1),
      'action_prosrc', (select prosrc from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='record_voc_feedback_action' limit 1),
      'helper_grants', (
        select coalesce(jsonb_agg(jsonb_build_object('routine', routine_name, 'grantee', grantee, 'privilege', privilege_type) order by routine_name, grantee), '[]'::jsonb)
        from information_schema.routine_privileges
        where specific_schema='public'
          and routine_name in ('_voc273_build_feedback_row','_voc273_log_audit')
          and grantee in ('anon','authenticated','PUBLIC')
      ),
      'submit_uses_app_resolve', (
        select position('_app_resolve_customer_tenant_for_auth' in coalesce(prosrc,''))>0
        from pg_proc p join pg_namespace n on n.oid=p.pronamespace
        where n.nspname='public' and p.proname='submit_voc_feedback' limit 1
      )
    ) as r`,
  ),
).r;

const insights = live.insights_prosrc || "";
const action = live.action_prosrc || "";
const liveChecks = {
  no_greatest_17: !insights.includes("greatest(v_onboarding_count, 17)"),
  no_initiative_insert: !/insert into public\.voc_product_initiatives/i.test(insights),
  has_pending: action.includes("customer_notify_pending"),
  has_failed: action.includes("customer_notify_failed"),
  helper_grants_empty: Array.isArray(live.helper_grants) && live.helper_grants.length === 0,
  submit_aligned: live.submit_uses_app_resolve === true,
};
console.log(JSON.stringify({ live: liveChecks, helper_grants: live.helper_grants }, null, 2));
if (Object.values(liveChecks).some((v) => v !== true)) {
  console.error("LIVE_FAIL");
  process.exit(2);
}
console.log("LIVE_PASS");
