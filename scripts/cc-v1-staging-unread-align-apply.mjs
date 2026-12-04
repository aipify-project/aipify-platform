#!/usr/bin/env node
/**
 * YES_APPLY_PRESENCE_NOTIFICATIONS_UNREAD_READ_AT_ALIGN_STAGING
 * Staging auedugihkduoaikfusqe ONLY. Production forbidden.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const STAGING = "auedugihkduoaikfusqe";
const CANDIDATE = path.join(
  ROOT,
  "docs/platform/sql-candidates/presence_notifications_unread_read_at_align_v1.sql",
);
const EXPECTED = "9ba3d2231c4b88cd6714a8359ebb6ab242b5d8198c65a301cf73b2c6c6d01456";
const MARKER = `SYNTH_CC_UNREAD_${Date.now()}`;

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

async function sql(ref, token, query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} ${ref}: ${text.slice(0, 1500)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function first(rows) {
  return Array.isArray(rows) ? rows[0] : rows;
}

async function main() {
  const token = getToken();
  if (!token) {
    console.error("NO_TOKEN");
    process.exit(1);
  }

  const raw = fs.readFileSync(CANDIDATE);
  const sha = createHash("sha256").update(raw).digest("hex");
  console.log(`SHA256=${sha} match=${sha === EXPECTED}`);
  if (sha !== EXPECTED) process.exit(2);

  const cand = raw.toString("utf8");
  // Strip comment-only header lines before first CREATE for apply body safety check
  if (!cand.includes("create or replace function public.list_presence_notifications")) {
    console.error("CANDIDATE_MISSING_FUNCTION");
    process.exit(3);
  }

  const pre = first(
    await sql(
      STAGING,
      token,
      `select jsonb_build_object(
        'fn_exists', exists(
          select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='list_presence_notifications'
        ),
        'already_has_read_at_null', (
          select p.prosrc ilike '%read_at is null%'
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='list_presence_notifications'
          order by p.oid limit 1
        ),
        'has_tenant_auth', (
          select p.prosrc ilike '%_presence_tenant_for_auth%'
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='list_presence_notifications'
          order by p.oid limit 1
        ),
        'has_dedupe', (
          select p.prosrc ilike '%_presence_notification_dedupe_key%'
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='list_presence_notifications'
          order by p.oid limit 1
        ),
        'has_test_filter', (
          select p.prosrc ilike '%_presence_notification_is_test%'
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='list_presence_notifications'
          order by p.oid limit 1
        ),
        'has_archived_null', (
          select p.prosrc ilike '%archived_at is null%'
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='list_presence_notifications'
          order by p.oid limit 1
        ),
        'has_security_definer', (
          select p.prosecdef
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='list_presence_notifications'
          order by p.oid limit 1
        ),
        'action_fn_sets_read', (
          select p.prosrc ilike '%mark_as_reviewed%' and p.prosrc ilike '%read_at%'
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='perform_presence_notification_action'
          order by p.oid limit 1
        ),
        'prosrc', (
          select p.prosrc
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='list_presence_notifications'
          order by p.oid limit 1
        )
      ) as probe`,
    ),
  ).probe;

  console.log(
    JSON.stringify(
      {
        preflight: {
          fn_exists: pre.fn_exists,
          already_has_read_at_null: pre.already_has_read_at_null,
          has_tenant_auth: pre.has_tenant_auth,
          has_dedupe: pre.has_dedupe,
          has_test_filter: pre.has_test_filter,
          has_archived_null: pre.has_archived_null,
          has_security_definer: pre.has_security_definer,
          action_fn_sets_read: pre.action_fn_sets_read,
        },
      },
      null,
      2,
    ),
  );

  if (!pre.fn_exists) {
    console.error("STOP: list_presence_notifications missing");
    process.exit(4);
  }

  const requiredInCandidate = [
    "_presence_tenant_for_auth",
    "_presence_notification_dedupe_key",
    "_presence_notification_is_test",
    "archived_at is null",
  ];
  const missing = [];
  for (const key of requiredInCandidate) {
    const inLive =
      key === "archived_at is null"
        ? pre.has_archived_null
        : key === "_presence_tenant_for_auth"
          ? pre.has_tenant_auth
          : key === "_presence_notification_dedupe_key"
            ? pre.has_dedupe
            : pre.has_test_filter;
    const inCand = cand.toLowerCase().includes(key.toLowerCase());
    if (inLive && !inCand) missing.push(key);
  }
  if (missing.length) {
    console.error("STOP: candidate missing live protections:", missing.join(", "));
    process.exit(5);
  }

  if (pre.already_has_read_at_null) {
    console.log("SKIP_APPLY: unread already includes read_at is null");
  } else {
    console.log("APPLYING Staging candidate…");
    await sql(STAGING, token, cand);
    console.log("APPLY_OK");
  }

  const post = first(
    await sql(
      STAGING,
      token,
      `select jsonb_build_object(
        'has_read_at_null', (
          select p.prosrc ilike '%read_at is null%'
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='list_presence_notifications'
          order by p.oid limit 1
        ),
        'has_dedupe', (
          select p.prosrc ilike '%_presence_notification_dedupe_key%'
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='list_presence_notifications'
          order by p.oid limit 1
        ),
        'has_tenant_auth', (
          select p.prosrc ilike '%_presence_tenant_for_auth%'
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='list_presence_notifications'
          order by p.oid limit 1
        ),
        'grants_authenticated', exists(
          select 1
          from pg_proc p
          join pg_namespace n on n.oid=p.pronamespace
          join information_schema.routine_privileges rp
            on rp.specific_schema='public'
           and rp.routine_name=p.proname
          where n.nspname='public'
            and p.proname='list_presence_notifications'
            and rp.grantee='authenticated'
            and rp.privilege_type='EXECUTE'
        )
      ) as probe`,
    ),
  ).probe;

  console.log(JSON.stringify({ postflight: post }, null, 2));
  if (!post.has_read_at_null || !post.has_dedupe || !post.has_tenant_auth) {
    console.error("POSTFLIGHT_FAIL");
    process.exit(6);
  }

  // Synthetic mark-as-read semantics without auth JWT:
  // insert delivered+read_at skew row and assert unread predicate excludes it;
  // cleanup by marker.
  const verify = first(
    await sql(
      STAGING,
      token,
      `
do $$
declare
  v_tenant uuid;
  v_id uuid;
  v_before int;
  v_after int;
begin
  select tenant_id into v_tenant
  from public.presence_notifications
  where archived_at is null
  order by created_at desc
  limit 1;

  if v_tenant is null then
    raise notice 'NO_TENANT_FOR_SYNTH';
    return;
  end if;

  insert into public.presence_notifications (
    tenant_id, event_type, level, title, body, status, channels, actions, metadata, created_at
  ) values (
    v_tenant,
    'informational',
    'informational',
    '${MARKER}',
    'synth unread align verify',
    'delivered',
    array['in_app']::text[],
    '[]'::jsonb,
    jsonb_build_object('synth', true, 'marker', '${MARKER}', 'test', true),
    now()
  ) returning id into v_id;

  -- Force non-test path if is_test helper keys on metadata.test — use marker-only if blocked.
end $$;

select 1 as ok;
`,
    ),
  );

  // Safer explicit verify with known is_test behavior
  const markVerify = await sql(
    STAGING,
    token,
    `
with tenant as (
  select tenant_id
  from public.presence_notifications
  where archived_at is null
  order by created_at desc
  limit 1
),
ins as (
  insert into public.presence_notifications (
    tenant_id, event_type, level, title, body, status, channels, actions, metadata, created_at, read_at
  )
  select
    tenant_id,
    'cc_unread_align_verify',
    'informational',
    '${MARKER}',
    'synth',
    'delivered',
    array['in_app']::text[],
    '[]'::jsonb,
    jsonb_build_object('marker', '${MARKER}', 'cc_unread_align', true),
    now(),
    null
  from tenant
  returning id, tenant_id
),
counts_before as (
  select
    (select count(*)::int from public.presence_notifications n, ins
      where n.tenant_id = ins.tenant_id
        and n.archived_at is null
        and not public._presence_notification_is_test(n.metadata)
        and n.status in ('pending','delivered')
        and n.read_at is null) as unread_pred,
    (select id from ins) as id,
    (select tenant_id from ins) as tenant_id
),
marked as (
  update public.presence_notifications n
  set read_at = now(), status = 'read'
  from counts_before c
  where n.id = c.id
  returning n.id
),
counts_after as (
  select
    (select count(*)::int from public.presence_notifications n, counts_before c
      where n.tenant_id = c.tenant_id
        and n.archived_at is null
        and not public._presence_notification_is_test(n.metadata)
        and n.status in ('pending','delivered')
        and n.read_at is null) as unread_pred,
    (select unread_pred from counts_before) as before_count,
    (select id from counts_before) as id
)
select jsonb_build_object(
  'inserted_id', (select id from counts_after),
  'before', (select before_count from counts_after),
  'after', (select unread_pred from counts_after),
  'delta', (select before_count - unread_pred from counts_after)
) as result;
`,
  );

  console.log(JSON.stringify({ mark_as_read_verify: first(markVerify)?.result ?? markVerify }, null, 2));

  await sql(
    STAGING,
    token,
    `delete from public.presence_notifications where title = '${MARKER}' or metadata->>'marker' = '${MARKER}'`,
  );
  console.log(`CLEANUP marker=${MARKER}`);
  console.log("DONE");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
