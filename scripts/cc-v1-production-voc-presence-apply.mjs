#!/usr/bin/env node
/**
 * Production VOC Core sync + Presence unread list/inbox aligns.
 * Tokens:
 *   YES_APPLY_PRODUCTION_VOC_FEEDBACK_CORE_SYNC
 *   YES_APPLY_PRESENCE_NOTIFICATIONS_UNREAD_READ_AT_ALIGN_PRODUCTION
 *   YES_APPLY_PRESENCE_NOTIFICATION_INBOX_UNREAD_READ_AT_ALIGN_PRODUCTION
 * No email/push. No Presence Stack reinstall. No destructive VOC data ops.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROD = "qbcqoixhrvhnuwphefvw";
const CAPTURE_DIR = path.join(
  ROOT,
  "docs/platform/sql-candidates/captures/production_cc_v1_preapply_" + Date.now(),
);

const VOC = {
  base: {
    rel: "docs/platform/sql-candidates/staging_voc_feedback_core_sync_base_v1.sql",
    sha: "8f233b770e964870e006540e537495316effdb56fcef9bcf0c7f1990413c7655",
  },
  align: {
    rel: "docs/platform/sql-candidates/staging_voc_feedback_core_sync_company_align_v1.sql",
    sha: "288cf86997a81bc2ca4c693d6017fd07870342a21c7f4163ff2464ba3c35829c",
  },
  rollback: {
    rel: "docs/platform/sql-candidates/staging_voc_feedback_core_sync_rollback_v1.sql",
    sha: "247cb7fba0ae4b1a7766d1257e15d92f86f1c86ef60261f62dea1952f0d3851c",
  },
};
const LIST_ALIGN = {
  rel: "docs/platform/sql-candidates/presence_notifications_unread_read_at_align_v1.sql",
  sha: "9ba3d2231c4b88cd6714a8359ebb6ab242b5d8198c65a301cf73b2c6c6d01456",
};
const INBOX_ALIGN = {
  rel: "docs/platform/sql-candidates/presence_notification_inbox_unread_read_at_align_v1.sql",
  sha: "c4a9ae108215031cf5389c3e69ccab371bce0caa7369206c6c0ec49396095a6d",
};

function getToken() {
  if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN.trim();
  const p = path.join(os.homedir(), ".supabase", "access-token");
  if (fs.existsSync(p)) return fs.readFileSync(p, "utf8").trim();
  return execSync('security find-generic-password -s "Supabase CLI" -w 2>/dev/null', {
    encoding: "utf8",
    timeout: 5000,
  }).trim();
}
function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}
async function sql(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${PROD}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 5000)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
function first(rows) {
  return Array.isArray(rows) ? rows[0] : rows;
}
function fail(msg) {
  console.error(`STOP: ${msg}`);
  process.exit(2);
}
function assert(cond, msg) {
  if (!cond) fail(msg);
}
function verifySha(f) {
  const abs = path.join(ROOT, f.rel);
  const got = sha256(fs.readFileSync(abs));
  console.log(`SHA ${f.rel} match=${got === f.sha}`);
  if (got !== f.sha) fail(`SHA mismatch ${f.rel} got=${got}`);
  return abs;
}

async function captureBaseline(label, names) {
  fs.mkdirSync(CAPTURE_DIR, { recursive: true });
  const rows = first(
    await sql(`
select coalesce(jsonb_agg(jsonb_build_object(
  'proname', p.proname,
  'oid', p.oid::text,
  'pronargs', p.pronargs,
  'def', pg_get_functiondef(p.oid),
  'acl', coalesce((select jsonb_agg(jsonb_build_object('grantee', grantee, 'privilege', privilege_type) order by grantee, privilege_type)
    from information_schema.routine_privileges rp
    where rp.specific_schema='public' and rp.routine_name=p.proname), '[]'::jsonb)
) order by p.proname, p.oid), '[]'::jsonb) as r
from pg_proc p
join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname = any(array[${names.map((n) => `'${n}'`).join(",")}])
`),
  ).r;
  const out = path.join(CAPTURE_DIR, `${label}_functions.json`);
  fs.writeFileSync(out, JSON.stringify(rows, null, 2));
  console.log(`CAPTURE ${label} functions -> ${path.relative(ROOT, out)} count=${Array.isArray(rows) ? rows.length : 0}`);
  return rows;
}

async function step1Voc() {
  console.log("\n=== STEP 1 VOC PRODUCTION ===");
  for (const f of [VOC.base, VOC.align, VOC.rollback]) verifySha(f);

  const pre = first(
    await sql(`
select jsonb_build_object(
  'table', to_regclass('public.voc_feedback_submissions') is not null,
  'row_count', (select count(*)::int from public.voc_feedback_submissions),
  'submit', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='submit_voc_feedback'),
  'app_resolve', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_app_resolve_customer_tenant_for_auth'),
  'companies', to_regclass('public.companies') is not null,
  'platform_admins', to_regclass('public.platform_admins') is not null,
  'gaps', jsonb_build_object(
    'insights_greatest_17', (select position('greatest(v_onboarding_count, 17)' in coalesce(prosrc,''))>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='get_voc_global_insights' limit 1),
    'super_active', (select position('coalesce(pa.status' in coalesce(prosrc,''))>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_voc273_require_super_admin' limit 1),
    'notify_pending', (select position('customer_notify_pending' in coalesce(prosrc,''))>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='record_voc_feedback_action' limit 1),
    'helper_grants', (select count(*)::int from information_schema.routine_privileges where specific_schema='public' and routine_name in ('_voc273_build_feedback_row','_voc273_log_audit') and grantee in ('anon','authenticated','PUBLIC'))
  )
) as r`),
  ).r;
  console.log(JSON.stringify({ voc_preflight: pre }, null, 2));
  assert(pre.table && pre.submit && pre.app_resolve && pre.companies && pre.platform_admins, "VOC Production schema incompatible");
  const rowCountBefore = Number(pre.row_count ?? 0);

  await captureBaseline("voc", [
    "submit_voc_feedback",
    "get_customer_voc_feedback_history",
    "get_voc_feedback_center",
    "record_voc_feedback_action",
    "get_voc_global_insights",
    "record_voc_product_initiative",
    "_voc273_require_platform_admin",
    "_voc273_require_super_admin",
    "_voc273_log_audit",
    "_voc273_build_feedback_row",
  ]);
  const tableBase = first(
    await sql(`
select jsonb_build_object(
  'submissions', (select count(*)::int from public.voc_feedback_submissions),
  'initiatives', (select count(*)::int from public.voc_product_initiatives),
  'audit', (select count(*)::int from public.voc_feedback_audit_logs),
  'cols', (select coalesce(jsonb_agg(column_name order by ordinal_position),'[]'::jsonb) from information_schema.columns where table_schema='public' and table_name='voc_feedback_submissions')
) as r`),
  ).r;
  fs.writeFileSync(path.join(CAPTURE_DIR, "voc_table_baseline.json"), JSON.stringify(tableBase, null, 2));

  const baseSql = fs.readFileSync(path.join(ROOT, VOC.base.rel), "utf8");
  const alignSql = fs.readFileSync(path.join(ROOT, VOC.align.rel), "utf8");
  console.log("APPLY_TXN VOC base+align");
  await sql(`begin;\n${baseSql}\n${alignSql}\ncommit;`);
  console.log("APPLY_TXN_OK VOC");

  const post = first(
    await sql(`
select jsonb_build_object(
  'row_count', (select count(*)::int from public.voc_feedback_submissions),
  'submit_app_resolve', (select position('_app_resolve_customer_tenant_for_auth' in coalesce(prosrc,''))>0 and position('_presence_tenant_for_auth' in coalesce(prosrc,''))=0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='submit_voc_feedback' limit 1),
  'insights_no_greatest', (select position('greatest(v_onboarding_count, 17)' in coalesce(prosrc,''))=0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='get_voc_global_insights' limit 1),
  'notify_pending', (select position('customer_notify_pending' in coalesce(prosrc,''))>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='record_voc_feedback_action' limit 1),
  'no_caller_delivery', (select position('p_payload->>''delivery_status''' in coalesce(prosrc,''))=0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='record_voc_feedback_action' limit 1),
  'super_active', (select position('coalesce(pa.status' in coalesce(prosrc,''))>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_voc273_require_super_admin' limit 1),
  'helper_grants', (select count(*)::int from information_schema.routine_privileges where specific_schema='public' and routine_name in ('_voc273_build_feedback_row','_voc273_log_audit') and grantee in ('anon','authenticated','PUBLIC'))
) as r`),
  ).r;
  console.log(JSON.stringify({ voc_postflight: post }, null, 2));
  assert(Number(post.row_count) === rowCountBefore, `VOC data changed ${rowCountBefore} -> ${post.row_count}`);
  assert(post.submit_app_resolve === true, "submit lost app resolve");
  assert(post.insights_no_greatest === true, "fabricated insights remain");
  assert(post.notify_pending === true, "notify pending missing");
  assert(post.no_caller_delivery === true, "caller delivery_status still trusted");
  assert(post.super_active === true, "active super_admin missing");
  assert(Number(post.helper_grants) === 0, "helper grants remain");
  console.log("STEP1_PASS");
  return { rowCountBefore, post };
}

async function step2ListUnread() {
  console.log("\n=== STEP 2 LIST UNREAD PRODUCTION ===");
  verifySha(LIST_ALIGN);

  const pre = first(
    await sql(`
select jsonb_build_object(
  'list', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='list_presence_notifications'),
  'dedupe', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_presence_notification_dedupe_key'),
  'is_test', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_presence_notification_is_test'),
  'tenant', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_presence_tenant_for_auth'),
  'list_src', (select prosrc from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='list_presence_notifications' limit 1)
) as r`),
  ).r;
  assert(pre.list && pre.dedupe && pre.is_test && pre.tenant, "Presence list deps missing — STOP");
  const src = String(pre.list_src || "");
  // Preserve-or-restore: candidate must include all protected semantics
  const cand = fs.readFileSync(path.join(ROOT, LIST_ALIGN.rel), "utf8");
  for (const needle of [
    "_presence_notification_dedupe_key",
    "_presence_notification_is_test",
    "archived_at is null",
    "read_at is null",
    "_presence_tenant_for_auth",
  ]) {
    assert(cand.toLowerCase().includes(needle.toLowerCase()), `candidate missing protection: ${needle}`);
  }
  // If Production already has stronger unread alignment, skip replace
  const already =
    /read_at is null/i.test(src) &&
    /_presence_notification_dedupe_key/i.test(src) &&
    /_presence_notification_is_test/i.test(src) &&
    /archived_at is null/i.test(src);
  console.log(JSON.stringify({ list_already_protected: already }));

  await captureBaseline("list_presence_notifications", ["list_presence_notifications"]);

  if (already) {
    console.log("APPLY_SKIP list already has protected unread semantics");
  } else {
    // Stop if Production has protections candidate would drop (OAA-only without helpers already checked)
    console.log("APPLY list unread align");
    await sql(cand);
    console.log("APPLY_OK list unread");
  }

  const postSrc = first(
    await sql(`
select prosrc as s from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname='list_presence_notifications' limit 1`),
  ).s;
  const checks = {
    has_dedupe: /_presence_notification_dedupe_key/i.test(postSrc),
    has_is_test: /_presence_notification_is_test/i.test(postSrc),
    has_archived_null: /archived_at is null/i.test(postSrc),
    has_read_at_null: /read_at is null/i.test(postSrc),
    has_tenant: /_presence_tenant_for_auth/i.test(postSrc),
    list_distinct_on: /distinct on/i.test(postSrc),
    unread_count_read_at: /unread_count[\s\S]*read_at is null/i.test(postSrc),
  };
  console.log(JSON.stringify({ list_postflight: checks }, null, 2));
  assert(Object.values(checks).every(Boolean), "list protections/count consistency failed — STOP");
  // Compatible dedupe: list uses distinct on; unread_count filters same tenant/archive/test/status/read_at (sealed Staging-proven)
  assert(/status in \('pending', 'delivered'\)/i.test(postSrc), "unread status filter missing");
  console.log("STEP2_PASS");
  return checks;
}

async function step3InboxUnread() {
  console.log("\n=== STEP 3 INBOX UNREAD PRODUCTION ===");
  verifySha(INBOX_ALIGN);

  const pre = first(
    await sql(`
select jsonb_build_object(
  'inbox', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='list_presence_notification_inbox'),
  'list_has_read_at', (
    select position('read_at is null' in coalesce(prosrc,''))>0
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='list_presence_notifications' limit 1
  ),
  'inbox_src', (select prosrc from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='list_presence_notification_inbox' limit 1)
) as r`),
  ).r;
  assert(pre.inbox === true, "inbox RPC missing");
  assert(pre.list_has_read_at === true, "STEP2 dependency failed");
  const cand = fs.readFileSync(path.join(ROOT, INBOX_ALIGN.rel), "utf8");
  for (const needle of [
    "_presence_notification_dedupe_key",
    "_presence_notification_is_test",
    "read_at is null",
    "_presence_tenant_for_auth",
  ]) {
    assert(cand.toLowerCase().includes(needle.toLowerCase()), `inbox candidate missing: ${needle}`);
  }

  await captureBaseline("list_presence_notification_inbox", ["list_presence_notification_inbox"]);

  const already = /read_at is null/i.test(String(pre.inbox_src || ""));
  if (already && /_presence_notification_dedupe_key/i.test(String(pre.inbox_src || ""))) {
    console.log("APPLY_SKIP inbox already protected");
  } else {
    console.log("APPLY inbox unread align");
    await sql(cand);
    console.log("APPLY_OK inbox unread");
  }

  const postSrc = first(
    await sql(`
select prosrc as s from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname='list_presence_notification_inbox' limit 1`),
  ).s;
  const checks = {
    has_dedupe: /_presence_notification_dedupe_key/i.test(postSrc),
    has_is_test: /_presence_notification_is_test/i.test(postSrc),
    has_read_at_null: /read_at is null/i.test(postSrc),
    has_tenant: /_presence_tenant_for_auth/i.test(postSrc),
    counts_unread: /'unread'[\s\S]*read_at is null|read_at is null[\s\S]*'unread'/i.test(postSrc) || /counts[\s\S]*read_at is null/i.test(postSrc),
  };
  console.log(JSON.stringify({ inbox_postflight: checks }, null, 2));
  assert(Object.values(checks).every(Boolean), "inbox postflight failed");
  console.log("STEP3_PASS");
  return checks;
}

async function main() {
  console.log(
    JSON.stringify(
      {
        env: PROD,
        tokens: [
          "YES_APPLY_PRODUCTION_VOC_FEEDBACK_CORE_SYNC",
          "YES_APPLY_PRESENCE_NOTIFICATIONS_UNREAD_READ_AT_ALIGN_PRODUCTION",
          "YES_APPLY_PRESENCE_NOTIFICATION_INBOX_UNREAD_READ_AT_ALIGN_PRODUCTION",
        ],
        capture_dir: path.relative(ROOT, CAPTURE_DIR),
      },
      null,
      2,
    ),
  );
  const voc = await step1Voc();
  const list = await step2ListUnread();
  const inbox = await step3InboxUnread();
  const summary = {
    result: "PASS",
    capture_dir: path.relative(ROOT, CAPTURE_DIR),
    voc,
    list,
    inbox,
  };
  fs.writeFileSync(path.join(CAPTURE_DIR, "apply_summary.json"), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((e) => {
  console.error("PROD_APPLY_FAIL", e);
  process.exit(1);
});
