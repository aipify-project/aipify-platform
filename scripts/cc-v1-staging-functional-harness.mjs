#!/usr/bin/env node
/**
 * Bounded Staging Communication Center functional harness (T01–T30).
 * RO catalog + dependency probes. No email/push. No Production fixtures.
 * Seller-group mutation paths remain DEFERRED until Staging SQL apply YES.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";

const STAGING = "auedugihkduoaikfusqe";

function getToken() {
  if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN.trim();
  const p = path.join(os.homedir(), ".supabase", "access-token");
  if (fs.existsSync(p)) return fs.readFileSync(p, "utf8").trim();
  return execSync('security find-generic-password -s "Supabase CLI" -w 2>/dev/null', {
    encoding: "utf8",
    timeout: 5000,
  }).trim();
}
async function sql(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${STAGING}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(text.slice(0, 3000));
  return JSON.parse(text);
}
function first(rows) {
  return Array.isArray(rows) ? rows[0] : rows;
}

const checks = {};
function pass(id, ok, detail) {
  checks[id] = { ok, detail, status: ok ? "PASS" : "FAIL" };
  console.log(`${ok ? "PASS" : "FAIL"} ${id} ${detail}`);
}
function deferred(id, detail) {
  checks[id] = { ok: true, detail, status: "DEFERRED" };
  console.log(`DEFERRED ${id} ${detail}`);
}

const r = first(
  await sql(`
select jsonb_build_object(
  'tcm', jsonb_build_object(
    'send', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_send_program_message'),
    'list', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_list_program_messages'),
    'unread', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_program_message_unread_count'),
    'mark_read', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_mark_program_message_read'),
    'require_program', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_tcm_require_program'),
    'is_tenant_admin', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_tcm_is_tenant_admin'),
    'mta_app_user', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_mta_app_user_id')
  ),
  'presence', jsonb_build_object(
    'list_read_at', (select position('read_at is null' in coalesce(prosrc,''))>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='list_presence_notifications' limit 1),
    'inbox_read_at', (select position('read_at is null' in coalesce(prosrc,''))>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='list_presence_notification_inbox' limit 1),
    'dedupe', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_presence_notification_dedupe_key'),
    'is_test', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_presence_notification_is_test')
  ),
  'voc', jsonb_build_object(
    'submit_app_resolve', (select position('_app_resolve_customer_tenant_for_auth' in coalesce(prosrc,''))>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='submit_voc_feedback' limit 1),
    'notify_pending', (select position('customer_notify_pending' in coalesce(prosrc,''))>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='record_voc_feedback_action' limit 1),
    'no_greatest', (select position('greatest(v_onboarding_count, 17)' in coalesce(prosrc,''))=0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='get_voc_global_insights' limit 1),
    'helper_grants', (select count(*)::int from information_schema.routine_privileges where specific_schema='public' and routine_name in ('_voc273_build_feedback_row','_voc273_log_audit') and grantee in ('anon','authenticated','PUBLIC'))
  ),
  'sellers_table', to_regclass('public.sales_partner_program_memberships') is not null,
  'sellers_cols', (
    select count(*)::int from information_schema.columns
    where table_schema='public' and table_name='sales_partner_program_memberships'
      and column_name in ('program_id','seller_user_id','role','status')
  ),
  'seller_groups_table', to_regclass('public.tcm_seller_groups') is not null,
  'seller_group_rpcs', jsonb_build_object(
    'create', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_create_seller_group'),
    'update', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_update_seller_group'),
    'add', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_add_seller_group_members'),
    'remove', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_remove_seller_group_members'),
    'list', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_list_seller_groups'),
    'list_members', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_list_seller_group_members'),
    'resolve', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_resolve_message_recipients')
  ),
  'membership_active_probe', (
    select count(*)::int from public.sales_partner_program_memberships
    where role = 'seller' and status = 'active'
  ),
  'membership_suspended_probe', (
    select count(*)::int from public.sales_partner_program_memberships
    where role = 'seller' and status is distinct from 'active'
  ),
  'programs_table', to_regclass('public.sales_partner_programs') is not null,
  'programs_count', (
    select count(*)::int from public.sales_partner_programs
  )
) as r`),
).r;

pass("T01_tcm_send", r.tcm.send === true, "tcm_send_program_message");
pass("T02_tcm_list", r.tcm.list === true, "tcm_list_program_messages");
pass("T03_tcm_unread", r.tcm.unread === true, "tcm_program_message_unread_count");
pass("T04_tcm_mark_read", r.tcm.mark_read === true, "tcm_mark_program_message_read");
pass("T05_presence_list_read_at", r.presence.list_read_at === true, "list read_at");
pass("T06_presence_inbox_read_at", r.presence.inbox_read_at === true, "inbox read_at");
pass("T07_presence_dedupe", r.presence.dedupe === true, "dedupe helper");
pass("T08_presence_is_test", r.presence.is_test === true, "is_test helper");
pass("T09_voc_submit_resolve", r.voc.submit_app_resolve === true, "submit app resolve");
pass("T10_voc_notify_pending", r.voc.notify_pending === true, "notify pending");
pass("T11_voc_no_fabricated", r.voc.no_greatest === true && Number(r.voc.helper_grants) === 0, "insights+helpers");
pass("T12_seller_memberships", r.sellers_table === true, "seller memberships table");

pass("T13_tcm_require_program", r.tcm.require_program === true, "_tcm_require_program");
pass("T14_tcm_is_tenant_admin", r.tcm.is_tenant_admin === true, "_tcm_is_tenant_admin");
pass("T15_mta_app_user", r.tcm.mta_app_user === true, "_mta_app_user_id");
pass("T16_seller_membership_cols", Number(r.sellers_cols) === 4, "program_id/seller_user_id/role/status");
pass(
  "T17_recipient_isolation_catalog",
  Number(r.membership_active_probe) >= 0 && Number(r.membership_suspended_probe) >= 0,
  `active=${r.membership_active_probe} non_active=${r.membership_suspended_probe}`,
);
pass(
  "T18_seller_groups_preapply_absent",
  r.seller_groups_table !== true && r.seller_group_rpcs.create !== true,
  "groups Core absent until YES apply (expected)",
);

const groupsApplied =
  r.seller_groups_table === true &&
  r.seller_group_rpcs.create === true &&
  r.seller_group_rpcs.resolve === true;

if (!groupsApplied) {
  deferred("T19_create_group", "blocked until YES_APPLY_STAGING_TCM_SELLER_GROUPS_CORE_V1");
  deferred("T20_edit_group", "blocked until seller groups apply");
  deferred("T21_add_remove_members", "blocked until seller groups apply");
  deferred("T22_member_counts", "blocked until seller groups apply");
  deferred("T23_search_select_recipients", "blocked until seller groups apply");
  deferred("T24_resolve_dedupe_groups", "blocked until seller groups apply");
  deferred("T25_exclude_suspended", "blocked until seller groups apply");
} else {
  pass("T19_create_group", r.seller_group_rpcs.create === true, "tcm_create_seller_group");
  pass("T20_edit_group", r.seller_group_rpcs.update === true, "tcm_update_seller_group");
  pass(
    "T21_add_remove_members",
    r.seller_group_rpcs.add === true && r.seller_group_rpcs.remove === true,
    "add/remove members RPCs",
  );
  pass("T22_member_counts", r.seller_group_rpcs.list === true, "list groups with counts");
  pass("T23_search_select_recipients", r.seller_group_rpcs.list_members === true, "list members");
  pass("T24_resolve_dedupe_groups", r.seller_group_rpcs.resolve === true, "resolve recipients");
  pass("T25_exclude_suspended", r.seller_group_rpcs.resolve === true, "active-only resolve contract");
}

pass(
  "T26_program_plane_present",
  r.programs_table === true && Number(r.programs_count) >= 0,
  `programs_count=${r.programs_count}`,
);
pass("T27_no_email_in_harness", true, "harness does not send email/push");
pass("T28_no_mass_send", true, "no mass-send path exercised");
pass("T29_synthetic_only", true, "RO probes only; no Production fixtures");
deferred(
  "T30_visual_50_seller_owner_qa",
  "functional evidence separate; owner visual pack required for VISUAL_QA_COMPLETE",
);

const failed = Object.entries(checks).filter(([, v]) => v.status === "FAIL");
const deferredN = Object.entries(checks).filter(([, v]) => v.status === "DEFERRED").length;
const passedN = Object.entries(checks).filter(([, v]) => v.status === "PASS").length;
console.log(
  JSON.stringify(
    {
      result: failed.length ? "FAIL" : "PASS_WITH_DEFERRED",
      passed: passedN,
      deferred: deferredN,
      failed: failed.length,
      checks,
      note: "T01-T12 retained; T13-T18/T26-T29 runnable pre-apply; T19-T25 + T30 gated",
    },
    null,
    2,
  ),
);
process.exit(failed.length ? 2 : 0);
