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
  base: "8f233b770e964870e006540e537495316effdb56fcef9bcf0c7f1990413c7655",
  align: "288cf86997a81bc2ca4c693d6017fd07870342a21c7f4163ff2464ba3c35829c",
  rollback: "247cb7fba0ae4b1a7766d1257e15d92f86f1c86ef60261f62dea1952f0d3851c",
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
const alignBody = fs.readFileSync(align, "utf8");
const rbBody = fs.readFileSync(rb, "utf8");

const insightsStart = baseBody.indexOf("create or replace function public.get_voc_global_insights()");
const insightsEnd = baseBody.indexOf("create or replace function public.record_voc_product_initiative");
const insightsChunk = insightsStart >= 0 && insightsEnd > insightsStart ? baseBody.slice(insightsStart, insightsEnd) : "";
const notifyStart = baseBody.indexOf("when 'notify_customer' then");
const notifyEnd = baseBody.indexOf("when 'merge_duplicates'");
const notifyChunk = notifyStart >= 0 && notifyEnd > notifyStart ? baseBody.slice(notifyStart, notifyEnd) : "";

const staticChecks = {
  sha_base_match: sha(base) === EXPECT.base,
  sha_align_match: sha(align) === EXPECT.align,
  sha_rollback_match: sha(rb) === EXPECT.rollback,
  sha_base: sha(base),
  sha_align: sha(align),
  sha_rollback: sha(rb),
  no_fabricated_greatest: !baseBody.includes("greatest(v_onboarding_count, 17)"),
  no_demo_initiative_insert: !/insert into public\.voc_product_initiatives[\s\S]*Onboarding improvement/i.test(baseBody),
  insights_read_only_flag: baseBody.includes("auto_initiative_insert"),
  insights_dollar_open: insightsChunk.includes("as $$"),
  insights_dollar_close: /\$\$;\s*$/m.test(insightsChunk.trimEnd()) || insightsChunk.includes("\n$$;\n"),
  no_broken_as_dollar: !/\nas \$\n/.test(baseBody) && !/\n\$;\n/.test(baseBody),
  notify_pending: baseBody.includes("customer_notify_pending"),
  notify_never_trusts_caller_delivery:
    !notifyChunk.includes("p_payload->>'delivery_status'") &&
    !notifyChunk.includes("p_payload->>'delivery_reference'"),
  notify_always_pending_branch: /v_event_type := 'customer_notify_pending'/.test(notifyChunk),
  notify_no_customer_notified_from_caller: !/v_event_type := 'customer_notified'/.test(notifyChunk),
  helper_revoke: baseBody.includes("revoke all on function public._voc273_build_feedback_row"),
  log_audit_revoke_4arg: baseBody.includes(
    "revoke all on function public._voc273_log_audit(uuid, text, text, jsonb)",
  ),
  no_false_3arg_log_audit_revoke:
    !baseBody.includes("_voc273_log_audit(uuid, text, text)") &&
    !alignBody.includes("_voc273_log_audit(uuid, text, text)") &&
    !rbBody.includes("_voc273_log_audit(uuid, text, text)"),
  active_super_admin: /role = 'super_admin'[\s\S]*coalesce\(pa\.status, 'active'\) = 'active'/.test(baseBody),
  active_platform_admin: /_voc273_require_platform_admin[\s\S]*coalesce\(pa\.status, 'active'\) = 'active'/.test(
    baseBody,
  ),
  rollback_no_drop_table: !/^\s*drop\s+table\b/im.test(rbBody),
  rollback_preserves_history: /preserv/i.test(rbBody) || /retained/i.test(rbBody),
};

console.log(JSON.stringify({ static: staticChecks }, null, 2));
const staticFail = Object.entries(staticChecks).filter(([k, v]) => {
  if (k.startsWith("sha_") && !k.endsWith("_match")) return false;
  return v !== true;
});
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
      'super_prosrc', (select prosrc from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_voc273_require_super_admin' limit 1),
      'helper_grants', (
        select coalesce(jsonb_agg(jsonb_build_object('routine', routine_name, 'grantee', grantee, 'privilege', privilege_type) order by routine_name, grantee), '[]'::jsonb)
        from information_schema.routine_privileges
        where specific_schema='public'
          and routine_name in ('_voc273_build_feedback_row','_voc273_log_audit')
          and grantee in ('anon','authenticated','PUBLIC')
      ),
      'log_audit_argmodes', (
        select coalesce(jsonb_agg(p.pronargs order by p.oid), '[]'::jsonb)
        from pg_proc p join pg_namespace n on n.oid=p.pronamespace
        where n.nspname='public' and p.proname='_voc273_log_audit'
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
const superSrc = live.super_prosrc || "";
const liveChecks = {
  no_greatest_17: !insights.includes("greatest(v_onboarding_count, 17)"),
  no_initiative_insert: !/insert into public\.voc_product_initiatives/i.test(insights),
  has_pending: action.includes("customer_notify_pending"),
  notify_no_caller_delivery_status: !action.includes("p_payload->>'delivery_status'"),
  notify_no_customer_notified_assign: !/v_event_type := 'customer_notified'/.test(action),
  super_requires_active: superSrc.includes("coalesce(pa.status, 'active') = 'active'"),
  helper_grants_empty: Array.isArray(live.helper_grants) && live.helper_grants.length === 0,
  log_audit_only_4arg:
    Array.isArray(live.log_audit_argmodes) &&
    live.log_audit_argmodes.length === 1 &&
    live.log_audit_argmodes[0] === 4,
  submit_aligned: live.submit_uses_app_resolve === true,
};
console.log(JSON.stringify({ live: liveChecks, helper_grants: live.helper_grants }, null, 2));
if (Object.values(liveChecks).some((v) => v !== true)) {
  console.error("LIVE_FAIL");
  process.exit(2);
}
console.log("LIVE_PASS");
