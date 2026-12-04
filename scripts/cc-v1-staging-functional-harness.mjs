#!/usr/bin/env node
/**
 * Bounded Staging Communication Center functional harness (T01–T12 subset).
 * No email/push. No Production fixtures. Synthetic marker cleanup for VOC only when used.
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
  checks[id] = { ok, detail };
  console.log(`${ok ? "PASS" : "FAIL"} ${id} ${detail}`);
}

const r = first(
  await sql(`
select jsonb_build_object(
  'tcm', jsonb_build_object(
    'send', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_send_program_message'),
    'list', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_list_program_messages'),
    'unread', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_program_message_unread_count'),
    'mark_read', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='tcm_mark_program_message_read')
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
  'comm_mgmt_center', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname ilike '%communication%management%')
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

const failed = Object.entries(checks).filter(([, v]) => !v.ok);
console.log(JSON.stringify({ result: failed.length ? "FAIL" : "PASS", checks, note: "T13-T30 visual/50-seller owner-gated" }, null, 2));
process.exit(failed.length ? 2 : 0);
