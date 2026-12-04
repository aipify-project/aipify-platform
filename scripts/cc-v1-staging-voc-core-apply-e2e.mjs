#!/usr/bin/env node
/**
 * YES_APPLY_STAGING_VOC_FEEDBACK_CORE_SYNC
 * Staging auedugihkduoaikfusqe ONLY. Production forbidden. No email/push.
 * Applies base+align in one transaction, then authenticated E2E with scoped synth cleanup.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const STAGING = "auedugihkduoaikfusqe";
const PRODUCTION = "qbcqoixhrvhnuwphefvw";
const MARKER = `SYNTH_VOC_CORE_${Date.now()}`;
const CUSTOMER_AUTH = "16649acd-2e18-49b8-965d-1cb10c54f6a3";
const CUSTOMER_COMPANY = "a69a32dc-012d-40c4-a7b3-c9d42e890f1f";
const SUPER_AUTH = "23d6ff89-3645-4278-a7d6-cf390a333ee2";
const SUSPENDED_PA_AUTH = "453c883f-4e76-41cf-a92f-959e89414c0e";

const FILES = [
  {
    rel: "docs/platform/sql-candidates/staging_voc_feedback_core_sync_base_v1.sql",
    sha: "8f233b770e964870e006540e537495316effdb56fcef9bcf0c7f1990413c7655",
  },
  {
    rel: "docs/platform/sql-candidates/staging_voc_feedback_core_sync_company_align_v1.sql",
    sha: "288cf86997a81bc2ca4c693d6017fd07870342a21c7f4163ff2464ba3c35829c",
  },
];
const ROLLBACK = {
  rel: "docs/platform/sql-candidates/staging_voc_feedback_core_sync_rollback_v1.sql",
  sha: "247cb7fba0ae4b1a7766d1257e15d92f86f1c86ef60261f62dea1952f0d3851c",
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
  const res = await fetch(`https://api.supabase.com/v1/projects/${STAGING}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 4000)}`);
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

async function cleanup(ids = []) {
  const idList = (ids || []).filter(Boolean).map((id) => `'${id}'::uuid`).join(",");
  const idPred = idList ? `feedback_id = any(array[${idList}]::uuid[])` : "false";
  const subPred = idList ? `id = any(array[${idList}]::uuid[])` : "false";
  // Keep VOC deletes outside auth.users so a auth delete failure cannot roll them back.
  try {
    await sql(`
delete from public.voc_feedback_audit_logs
where summary ilike '%${MARKER}%'
   or context::text ilike '%${MARKER}%'
   or (${idPred});
delete from public.voc_feedback_submissions
where (${subPred})
   or title ilike '%${MARKER}%'
   or description ilike '%${MARKER}%';
delete from public.organization_users where organization_id in (
  select id from public.organizations where slug = 'synth-voc-${MARKER.toLowerCase()}'
);
delete from public.users where full_name = '${MARKER} cross-tenant';
delete from public.customers where email = 'synth-voc-${MARKER.toLowerCase()}@customer.example';
delete from public.organizations where slug = 'synth-voc-${MARKER.toLowerCase()}';
delete from public.companies where slug = 'synth-voc-${MARKER.toLowerCase()}';
`);
  } catch (e) {
    console.error("CLEANUP_WARN_CORE", String(e).slice(0, 1500));
  }
  try {
    await sql(`delete from auth.users where email = 'synth-voc-${MARKER.toLowerCase()}@customer.example';`);
  } catch (e) {
    console.error("CLEANUP_WARN_AUTH", String(e).slice(0, 800));
  }
}

async function main() {
  console.log(JSON.stringify({ token: "YES_APPLY_STAGING_VOC_FEEDBACK_CORE_SYNC", env: STAGING, production: "forbidden", marker: MARKER }, null, 2));

  for (const f of [...FILES, ROLLBACK]) {
    const abs = path.join(ROOT, f.rel);
    const got = sha256(fs.readFileSync(abs));
    console.log(`SHA ${f.rel} match=${got === f.sha}`);
    if (got !== f.sha) fail(`SHA mismatch ${f.rel} got=${got}`);
    const body = fs.readFileSync(abs, "utf8");
    if (body.includes(PRODUCTION) && /target:\s*production/i.test(body) && f.rel.includes("staging_voc_feedback_core_sync_base")) {
      fail(`base must not target Production apply`);
    }
  }

  const pre = first(
    await sql(`
select jsonb_build_object(
  'companies', to_regclass('public.companies') is not null,
  'platform_admins', to_regclass('public.platform_admins') is not null,
  'is_platform_admin', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='is_platform_admin'),
  'presence_tenant', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_presence_tenant_for_auth'),
  'app_resolve', exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='_app_resolve_customer_tenant_for_auth'),
  'app_resolve_company', (
    select position('company_id' in coalesce(prosrc,''))>0
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='_app_resolve_customer_tenant_for_auth' limit 1
  ),
  'customer_ready', (
    select public._app_resolve_customer_tenant_for_auth()
    from (select set_config('request.jwt.claim.sub','${CUSTOMER_AUTH}', true)) s
  ),
  'super_active', exists(
    select 1 from public.platform_admins
    where auth_user_id='${SUPER_AUTH}'::uuid and role='super_admin' and coalesce(status,'active')='active'
  ),
  'suspended_pa', exists(
    select 1 from public.platform_admins
    where auth_user_id='${SUSPENDED_PA_AUTH}'::uuid and coalesce(status,'active')<>'active'
  )
) as r`),
  ).r;
  console.log(JSON.stringify({ preflight: pre }, null, 2));
  assert(pre.companies && pre.platform_admins && pre.is_platform_admin, "core deps missing");
  assert(pre.presence_tenant && pre.app_resolve && pre.app_resolve_company, "tenant resolve deps missing");
  assert(pre.customer_ready?.resolution_state === "ready_candidate", "customer fixture not ready_candidate");
  assert(pre.customer_ready?.company_id === CUSTOMER_COMPANY, "customer company mismatch");
  assert(pre.super_active, "active super_admin missing");
  assert(pre.suspended_pa, "suspended platform admin fixture missing");

  const already = first(
    await sql(`
select jsonb_build_object(
  'submit_aligned', (
    select position('_app_resolve_customer_tenant_for_auth' in coalesce(prosrc,''))>0
      and position('_presence_tenant_for_auth' in coalesce(prosrc,''))=0
      and position('customer_notify_pending' in coalesce((
        select prosrc from pg_proc p2 join pg_namespace n2 on n2.oid=p2.pronamespace
        where n2.nspname='public' and p2.proname='record_voc_feedback_action' limit 1
      ),''))>0
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='submit_voc_feedback' limit 1
  ),
  'table', to_regclass('public.voc_feedback_submissions') is not null
) as r`),
  ).r;

  if (already.submit_aligned && already.table) {
    console.log("APPLY_TXN_SKIP already_aligned");
  } else {
    const baseSql = fs.readFileSync(path.join(ROOT, FILES[0].rel), "utf8");
    const alignSql = fs.readFileSync(path.join(ROOT, FILES[1].rel), "utf8");
    // One controlled transaction: no intermediate legacy company resolution exposure.
    const txn = `begin;\n${baseSql}\n${alignSql}\ncommit;`;
    console.log("APPLY_TXN base+align");
    await sql(txn);
    console.log("APPLY_TXN_OK");
  }

  const post = first(
    await sql(`
select jsonb_build_object(
  'tables', jsonb_build_object(
    'submissions', to_regclass('public.voc_feedback_submissions') is not null,
    'initiatives', to_regclass('public.voc_product_initiatives') is not null,
    'audit', to_regclass('public.voc_feedback_audit_logs') is not null
  ),
  'submit_uses_app_resolve', (
    select position('_app_resolve_customer_tenant_for_auth' in coalesce(prosrc,''))>0
      and position('_presence_tenant_for_auth' in coalesce(prosrc,''))=0
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='submit_voc_feedback' limit 1
  ),
  'history_uses_app_resolve', (
    select position('_app_resolve_customer_tenant_for_auth' in coalesce(prosrc,''))>0
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='get_customer_voc_feedback_history' limit 1
  ),
  'insights_prosrc', (select prosrc from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='get_voc_global_insights' limit 1),
  'action_prosrc', (select prosrc from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='record_voc_feedback_action' limit 1),
  'helper_grants', (
    select coalesce(jsonb_agg(jsonb_build_object('routine', routine_name, 'grantee', grantee, 'privilege', privilege_type) order by routine_name, grantee), '[]'::jsonb)
    from information_schema.routine_privileges
    where specific_schema='public'
      and routine_name in ('_voc273_build_feedback_row','_voc273_log_audit')
      and grantee in ('anon','authenticated','PUBLIC')
  ),
  'log_audit_nargs', (
    select coalesce(jsonb_agg(p.pronargs order by p.oid), '[]'::jsonb)
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='_voc273_log_audit'
  )
) as r`),
  ).r;

  assert(post.tables.submissions && post.tables.initiatives && post.tables.audit, "VOC tables missing after apply");
  assert(post.submit_uses_app_resolve === true, "submit still uses legacy resolve");
  assert(post.history_uses_app_resolve === true, "history missing app resolve");
  assert(!String(post.insights_prosrc || "").includes("greatest(v_onboarding_count, 17)"), "fabricated insights");
  assert(!/insert into public\.voc_product_initiatives/i.test(String(post.insights_prosrc || "")), "insights inserts initiatives");
  assert(String(post.action_prosrc || "").includes("customer_notify_pending"), "notify pending missing");
  assert(!String(post.action_prosrc || "").includes("p_payload->>'delivery_status'"), "caller delivery_status still trusted");
  assert(Array.isArray(post.helper_grants) && post.helper_grants.length === 0, "helpers still granted to clients");
  assert(Array.isArray(post.log_audit_nargs) && post.log_audit_nargs.length === 1 && post.log_audit_nargs[0] === 4, "unexpected log_audit overloads");

  // Cleanup any leftover synth tenants from interrupted prior runs
  await sql(`
do $pre$
begin
  delete from public.voc_feedback_audit_logs where summary ilike '%SYNTH_VOC_CORE_%' or context::text ilike '%SYNTH_VOC_CORE_%';
  delete from public.voc_feedback_submissions where title ilike '%SYNTH_VOC_CORE_%' or description ilike '%SYNTH_VOC_CORE_%';
  delete from public.organization_users where organization_id in (
    select id from public.organizations where slug like 'synth-voc-synth_voc_core_%'
  );
  delete from public.users where full_name like 'SYNTH_VOC_CORE_% cross-tenant';
  delete from public.customers where email like 'synth-voc-synth_voc_core_%@customer.example';
  delete from public.organizations where slug like 'synth-voc-synth_voc_core_%';
  delete from public.companies where slug like 'synth-voc-synth_voc_core_%';
  delete from auth.users where email like 'synth-voc-synth_voc_core_%@customer.example';
end;
$pre$;`);

  // --- Synthetic second tenant for cross-tenant denial ---
  const slug = `synth-voc-${MARKER.toLowerCase()}`;
  const email = `${slug}@customer.example`;
  const fixtureIds = first(
    await sql(`
with au as (
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values (
    '00000000-0000-0000-0000-000000000000',
    gen_random_uuid(),
    'authenticated',
    'authenticated',
    '${email}',
    crypt('synth-only-not-used', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"${MARKER} cross-tenant"}'::jsonb,
    now(),
    now()
  ) returning id
), co as (
  insert into public.companies (id, name, slug, is_platform)
  values (gen_random_uuid(), '${MARKER} Co', '${slug}', false)
  returning id
), org as (
  insert into public.organizations (id, name, slug, status)
  values (gen_random_uuid(), '${MARKER} Org', '${slug}', 'active')
  returning id
), cust as (
  insert into public.customers (id, company_id, email)
  select org.id, co.id, '${email}' from org, co
  returning id, company_id
), usr as (
  insert into public.users (id, auth_user_id, company_id, full_name, role, account_status)
  select au.id, au.id, co.id, '${MARKER} cross-tenant', 'owner', 'active'
  from au, co
  returning id, auth_user_id, company_id
), ou as (
  insert into public.organization_users (organization_id, user_id, role, status, joined_at)
  select org.id, usr.id, 'owner', 'active', now() from org, usr
  returning id
)
select jsonb_build_object(
  'auth_user_id', (select auth_user_id from usr),
  'company_id', (select company_id from usr),
  'org_id', (select id from org)
) as r`),
  ).r;
  const fixture = {
    ...fixtureIds,
    resolve: first(
      await sql(`
select public._app_resolve_customer_tenant_for_auth() as r
from (select set_config('request.jwt.claim.sub','${fixtureIds.auth_user_id}', true)) s`),
    ).r,
  };
  console.log(JSON.stringify({ cross_tenant_fixture: fixture }, null, 2));
  assert(fixture.resolve?.resolution_state === "ready_candidate", "cross-tenant fixture not ready");
  const OTHER_AUTH = fixture.auth_user_id;
  const OTHER_COMPANY = fixture.company_id;

  // Customer submit
  const submit = first(
    await sql(`
select public.submit_voc_feedback(jsonb_build_object(
  'feedback_type','improvement_suggestion',
  'title','${MARKER} customer submit',
  'description','Authenticated Staging E2E ${MARKER}',
  'priority','medium',
  'wants_response', false,
  'page_url','/app/feedback?token=secret-should-strip'
)) as r
from (select set_config('request.jwt.claim.sub','${CUSTOMER_AUTH}', true)) s`),
  ).r;
  console.log(JSON.stringify({ submit }, null, 2));
  assert(submit?.ok === true && submit?.id, `submit failed: ${JSON.stringify(submit)}`);
  const feedbackId = submit.id;
  assert(feedbackId, "missing feedback id");

  const row = first(
    await sql(`
select jsonb_build_object(
  'id', id,
  'company_id', company_id,
  'user_id', user_id,
  'title', title,
  'page_url', page_url,
  'workflow_status', workflow_status
) as r
from public.voc_feedback_submissions where id='${feedbackId}'::uuid`),
  ).r;
  assert(row.company_id === CUSTOMER_COMPANY, `wrong company_id persisted: ${row.company_id}`);
  assert(row.user_id === CUSTOMER_AUTH, "user_id mismatch");
  assert(!String(row.page_url || "").includes("token="), "query string leaked into page_url");

  const history = first(
    await sql(`
select public.get_customer_voc_feedback_history() as r
from (select set_config('request.jwt.claim.sub','${CUSTOMER_AUTH}', true)) s`),
  ).r;
  const historyText = JSON.stringify(history);
  assert(historyText.includes(MARKER) && historyText.includes(feedbackId), "customer history missing submitted feedback");

  const center = first(
    await sql(`
select public.get_voc_feedback_center('{}'::jsonb) as r
from (select set_config('request.jwt.claim.sub','${SUPER_AUTH}', true)) s`),
  ).r;
  assert(JSON.stringify(center).includes(feedbackId), "platform center missing feedback");

  const process = first(
    await sql(`
select public.record_voc_feedback_action(jsonb_build_object(
  'feedback_id','${feedbackId}',
  'action','update_status',
  'workflow_status','under_review',
  'summary','${MARKER} platform process'
)) as r
from (select set_config('request.jwt.claim.sub','${SUPER_AUTH}', true)) s`),
  ).r;
  console.log(JSON.stringify({ process }, null, 2));
  assert(process?.id === feedbackId || process?.workflow_status === "under_review", `process failed: ${JSON.stringify(process)}`);

  const notify = first(
    await sql(`
select public.record_voc_feedback_action(jsonb_build_object(
  'feedback_id','${feedbackId}',
  'action','notify_customer',
  'delivery_status','sent',
  'delivery_reference','fake-ref-${MARKER}',
  'summary','${MARKER} notify attempt'
)) as r
from (select set_config('request.jwt.claim.sub','${SUPER_AUTH}', true)) s`),
  ).r;
  console.log(JSON.stringify({ notify }, null, 2));
  const auditNotify = first(
    await sql(`
select jsonb_build_object('event_type', event_type, 'summary', summary) as r
from public.voc_feedback_audit_logs
where feedback_id='${feedbackId}'::uuid and summary ilike '%${MARKER} notify%'
order by created_at desc limit 1`),
  ).r;
  assert(auditNotify?.event_type === "customer_notify_pending", `notify not pending: ${JSON.stringify(auditNotify)}`);

  // Cross-tenant: other customer must not see company A feedback
  const otherHistory = first(
    await sql(`
select public.get_customer_voc_feedback_history() as r
from (select set_config('request.jwt.claim.sub','${OTHER_AUTH}', true)) s`),
  ).r;
  assert(!JSON.stringify(otherHistory).includes(feedbackId), "cross-tenant history leak");

  // Cross-tenant: other customer denied platform center
  let otherCenterDenied = false;
  try {
    await sql(`
select public.get_voc_feedback_center('{}'::jsonb) as r
from (select set_config('request.jwt.claim.sub','${OTHER_AUTH}', true)) s`);
  } catch (e) {
    otherCenterDenied = /not authorized/i.test(String(e));
  }
  if (!otherCenterDenied) {
    // some centers may return empty; require no foreign feedback id
    const leakCheck = first(
      await sql(`
select public.get_voc_feedback_center('{}'::jsonb) as r
from (select set_config('request.jwt.claim.sub','${OTHER_AUTH}', true)) s`).catch(() => [{ r: null }]),
    );
    if (leakCheck?.r) {
      assert(!JSON.stringify(leakCheck.r).includes(feedbackId), "cross-tenant center leak");
      otherCenterDenied = true;
    }
  }
  assert(otherCenterDenied, "cross-tenant platform access not denied");

  // Suspended administrator denied
  let suspendedDenied = false;
  try {
    await sql(`
select public.get_voc_feedback_center('{}'::jsonb) as r
from (select set_config('request.jwt.claim.sub','${SUSPENDED_PA_AUTH}', true)) s`);
  } catch (e) {
    suspendedDenied = /not authorized/i.test(String(e));
  }
  assert(suspendedDenied, "suspended administrator was not denied");

  // Internal helpers inaccessible to authenticated clients
  let helperDenied = false;
  try {
    await sql(`
do $$
begin
  perform set_config('request.jwt.claim.sub','${CUSTOMER_AUTH}', true);
  execute 'set local role authenticated';
  perform public._voc273_log_audit(null, 'test', '${MARKER}', '{}'::jsonb);
end $$;`);
  } catch (e) {
    helperDenied = /permission denied|not authorized|must be owner/i.test(String(e));
  }
  if (!helperDenied) {
    const priv = first(
      await sql(`
select count(*)::int as c
from information_schema.routine_privileges
where specific_schema='public'
  and routine_name='_voc273_log_audit'
  and grantee in ('anon','authenticated','PUBLIC')
  and privilege_type='EXECUTE'`),
    );
    helperDenied = Number(priv.c || priv) === 0;
  }
  assert(helperDenied, "internal helpers still executable by clients");

  // Insights: no fabricated stats
  const insights = first(
    await sql(`
select public.get_voc_global_insights() as r
from (select set_config('request.jwt.claim.sub','${SUPER_AUTH}', true)) s`),
  ).r;
  const insightsText = JSON.stringify(insights);
  assert(!insightsText.includes('"count":17') && !/Onboarding improvement/i.test(insightsText), "fabricated statistics present");

  await cleanup([feedbackId]);
  const leftover = first(
    await sql(`select count(*)::int as c from public.voc_feedback_submissions where title ilike '%${MARKER}%' or description ilike '%${MARKER}%'`),
  );
  assert(Number(leftover?.c ?? -1) === 0, `synthetic feedback not cleaned: ${JSON.stringify(leftover)}`);

  console.log(
    JSON.stringify(
      {
        result: "PASS",
        marker: MARKER,
        feedback_id: feedbackId,
        company_id: CUSTOMER_COMPANY,
        checks: [
          "hash_verified",
          "deps_verified",
          "txn_apply_base_align",
          "customer_submit",
          "company_id_persisted",
          "customer_history",
          "platform_receives",
          "platform_process",
          "cross_tenant_denied",
          "suspended_admin_denied",
          "helpers_inaccessible",
          "notify_pending",
          "no_fabricated_stats",
          "synth_cleanup",
        ],
      },
      null,
      2,
    ),
  );
}

main().catch(async (e) => {
  console.error("E2E_FAIL", e);
  try {
    await cleanup([]);
  } catch {}
  process.exit(1);
});
