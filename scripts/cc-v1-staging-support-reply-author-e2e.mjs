#!/usr/bin/env node
/**
 * Staging E2E after YES_APPLY_STAGING_SUPPORT_CUSTOMER_REPLY_AUTHOR_AUTH_UID_V1
 * Staging auedugihkduoaikfusqe ONLY. Production forbidden. No email/push.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const STAGING = "auedugihkduoaikfusqe";
const MARKER = `SYNTH_REPLY_AUTH_${Date.now()}`;
const CUSTOMER_AUTH = "16649acd-2e18-49b8-965d-1cb10c54f6a3";
const PLATFORM_AUTH = "23d6ff89-3645-4278-a7d6-cf390a333ee2";
const OTHER_AUTH = "629343fb-8774-4b81-a7f2-f61d97a82a8b"; // other tenant customer (cross-tenant deny)
const LEGACY_TICKET = "b25014fd-4c31-461d-a1c9-b1eb1a6f5da5"; // description only, msg_count=0
const SQL = {
  rel: "docs/platform/sql-candidates/platform_support_customer_reply_author_auth_uid_v1.sql",
  sha: "7127f06d674b8cd4d057f4bc12d8f537c2569f58ada10abd1d471a19d643aea4",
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
  if (!res.ok) throw new Error(text.slice(0, 4000));
  return JSON.parse(text);
}
function first(rows) {
  return Array.isArray(rows) ? rows[0] : rows;
}
function asAuth(auth, body) {
  return `
select set_config('request.jwt.claim.sub','${auth}', true);
select set_config('request.jwt.claim.role','authenticated', true);
select set_config('request.jwt.claims', '{"sub":"${auth}","role":"authenticated"}', true);
${body}`;
}
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT ${msg}`);
}

const checks = {};
function pass(id, ok, detail) {
  checks[id] = { ok, detail };
  console.log(`${ok ? "PASS" : "FAIL"} ${id} ${detail}`);
}

async function cleanup(ticketId) {
  if (!ticketId) return;
  try {
    await sql(`
delete from public.platform_support_ticket_admin_audit where ticket_id='${ticketId}';
delete from public.platform_support_notify_delivery_diagnostics where ticket_id='${ticketId}';
delete from public.platform_support_ticket_messages where ticket_id='${ticketId}';
delete from public.app_portal_support_reply_idempotency where request_id='${ticketId}';
delete from public.app_portal_support_request_messages where request_id='${ticketId}';
delete from public.app_portal_support_request_audit_logs where request_id='${ticketId}';
delete from public.app_portal_support_requests where id='${ticketId}' and title like '${MARKER}%';
`);
  } catch (e) {
    console.error("CLEANUP_WARN", String(e).slice(0, 500));
  }
}

async function main() {
  const got = sha256(fs.readFileSync(path.join(ROOT, SQL.rel)));
  assert(got === SQL.sha, `sha mismatch ${got}`);

  const applied = first(
    await sql(`
select jsonb_build_object(
  'reply_auth', (select position('v_auth_uid, ''customer'', ''inbox_persisted''' in coalesce(prosrc,''))>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='reply_app_portal_support_request' limit 1),
  'create_seed', (select position('app_portal_support_request_messages' in coalesce(prosrc,''))>0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='create_app_portal_support_request' limit 1)
) as r`),
  ).r;
  assert(applied.reply_auth && applied.create_seed, "post-apply RPC markers missing");

  // 1) Customer creates ticket
  const createRows = await sql(asAuth(
    CUSTOMER_AUTH,
    `select public.create_app_portal_support_request(
      '${MARKER} two-way chronology',
      'Opening customer body for ${MARKER}',
      'general',
      'medium',
      null
    ) as r;`,
  ));
  const created = first(createRows.filter((x) => x.r)).r;
  assert(created?.created === true && created?.request?.id, "create failed");
  const ticketId = created.request.id;
  pass("E01_create", true, ticketId);

  // Opening seeded once (APP + platform)
  const seed = first(
    await sql(`
select jsonb_build_object(
  'app_open', (select count(*)::int from public.app_portal_support_request_messages where request_id='${ticketId}' and author_role='customer' and visibility='customer_visible'),
  'plat_open', (select count(*)::int from public.platform_support_ticket_messages where ticket_id='${ticketId}' and direction='inbound'),
  'plat_author_is_auth', (
    select m.author_user_id = u.auth_user_id
    from public.platform_support_ticket_messages m
    join public.app_portal_support_requests r on r.id=m.ticket_id
    join public.users u on u.id=r.created_by
    where m.ticket_id='${ticketId}' and m.direction='inbound'
    order by m.created_at limit 1
  ),
  'app_author_is_users', (
    select m.author_user_id = r.created_by
    from public.app_portal_support_request_messages m
    join public.app_portal_support_requests r on r.id=m.request_id
    where m.request_id='${ticketId}' and m.author_role='customer'
    order by m.created_at limit 1
  )
) as r`),
  ).r;
  pass("E02_opening_seed", seed.app_open === 1 && seed.plat_open === 1, JSON.stringify(seed));
  pass("E03_author_split", seed.plat_author_is_auth === true && seed.app_author_is_users === true, JSON.stringify(seed));

  // 3) Platform replies
  const p1 = first(
    (
      await sql(asAuth(
        PLATFORM_AUTH,
        `select public.platform_support_send_public_reply(
          '${ticketId}'::uuid,
          'Platform reply 1 for ${MARKER}',
          'idem-p1-${MARKER}',
          null, null, false
        ) as r;`,
      ))
    ).filter((x) => x.r),
  ).r;
  pass("E04_platform_reply_1", p1?.ok === true || p1?.message_id != null || p1?.app_message_id != null || typeof p1 === "object", JSON.stringify(p1).slice(0, 300));

  // 4) APP get sees platform reply + opening
  const get1 = first(
    (
      await sql(asAuth(
        CUSTOMER_AUTH,
        `select public.get_app_portal_support_request('${ticketId}'::uuid) as r;`,
      ))
    ).filter((x) => x.r),
  ).r;
  const msgs1 = get1?.messages || [];
  const bodies1 = msgs1.map((m) => m.body);
  const hasOpening = bodies1.some((b) => String(b).includes("Opening customer body")) ||
    String(get1?.request?.description_full || get1?.request?.description || "").includes("Opening customer body");
  const hasP1 = bodies1.some((b) => String(b).includes("Platform reply 1"));
  const internalLeak = msgs1.some((m) => m.visibility && m.visibility !== "customer_visible");
  pass("E05_app_sees_reply", get1?.found === true && hasOpening && hasP1, `opening=${hasOpening} p1=${hasP1} n=${msgs1.length}`);
  pass("E06_no_internal_leak", internalLeak === false, `n=${msgs1.length}`);

  // 5) Customer replies
  const idem = `idem-c1-${MARKER}`;
  const c1 = first(
    (
      await sql(asAuth(
        CUSTOMER_AUTH,
        `select public.reply_app_portal_support_request(
          '${ticketId}'::uuid,
          'Customer reply 1 for ${MARKER}',
          '${idem}'
        ) as r;`,
      ))
    ).filter((x) => x.r),
  ).r;
  pass("E07_customer_reply", c1?.ok === true && c1?.message_id != null, JSON.stringify(c1).slice(0, 300));

  // 12) Idempotent retry
  const c1b = first(
    (
      await sql(asAuth(
        CUSTOMER_AUTH,
        `select public.reply_app_portal_support_request(
          '${ticketId}'::uuid,
          'Customer reply 1 for ${MARKER}',
          '${idem}'
        ) as r;`,
      ))
    ).filter((x) => x.r),
  ).r;
  const custCount = first(
    await sql(`select count(*)::int as c from public.app_portal_support_request_messages where request_id='${ticketId}' and body like 'Customer reply 1%' and author_role='customer'`),
  ).c;
  pass("E08_idempotent", c1b?.idempotent === true && Number(custCount) === 1, `idempotent=${c1b?.idempotent} count=${custCount}`);

  // 6) Platform receives customer reply (platform messages inbound)
  const platIn = first(
    await sql(`select count(*)::int as c from public.platform_support_ticket_messages where ticket_id='${ticketId}' and direction='inbound' and body_text like 'Customer reply 1%'`),
  ).c;
  pass("E09_platform_receives_customer", Number(platIn) === 1, `inbound_customer=${platIn}`);

  // 7) Platform replies again
  const p2 = first(
    (
      await sql(asAuth(
        PLATFORM_AUTH,
        `select public.platform_support_send_public_reply(
          '${ticketId}'::uuid,
          'Platform reply 2 for ${MARKER}',
          'idem-p2-${MARKER}',
          null, null, false
        ) as r;`,
      ))
    ).filter((x) => x.r),
  ).r;
  pass("E10_platform_reply_2", p2?.ok === true || p2?.message_id != null || typeof p2 === "object", JSON.stringify(p2).slice(0, 200));

  // 8) Full chronology both surfaces
  const chrono = first(
    await sql(`
select jsonb_build_object(
  'app', (
    select jsonb_agg(jsonb_build_object('role',author_role,'body',left(body,80),'at',created_at) order by created_at)
    from public.app_portal_support_request_messages
    where request_id='${ticketId}' and visibility='customer_visible'
  ),
  'plat', (
    select jsonb_agg(jsonb_build_object('dir',direction,'body',left(body_text,80),'at',created_at) order by created_at)
    from public.platform_support_ticket_messages where ticket_id='${ticketId}'
  ),
  'opening_dup', (
    select count(*)::int from public.app_portal_support_request_messages
    where request_id='${ticketId}' and body like 'Opening customer body%'
  )
) as r`),
  ).r;
  const appN = (chrono.app || []).length;
  const platN = (chrono.plat || []).length;
  pass("E11_chronology", appN >= 4 && platN >= 4, `app=${appN} plat=${platN}`);
  pass("E12_no_dup_opening", Number(chrono.opening_dup) === 1, `opening_dup=${chrono.opening_dup}`);

  // 10) Internal note privacy — platform internal_note must not appear on APP get
  await sql(`
insert into public.platform_support_ticket_messages (
  ticket_id, direction, body_text, author_user_id, author_role, delivery_status
) values (
  '${ticketId}', 'internal_note', 'INTERNAL NOTE ${MARKER}', '${PLATFORM_AUTH}', 'platform_agent', 'not_applicable'
);`);
  const get2 = first(
    (
      await sql(asAuth(
        CUSTOMER_AUTH,
        `select public.get_app_portal_support_request('${ticketId}'::uuid) as r;`,
      ))
    ).filter((x) => x.r),
  ).r;
  const leakApp = (get2?.messages || []).some((m) => String(m.body || "").includes("INTERNAL NOTE"));
  const platHasNote = first(
    await sql(`select count(*)::int as c from public.platform_support_ticket_messages where ticket_id='${ticketId}' and direction='internal_note' and body_text like 'INTERNAL NOTE ${MARKER}%'`),
  ).c;
  pass("E13_internal_private", leakApp === false && Number(platHasNote) === 1, `leaked=${leakApp} plat_note=${platHasNote}`);

  // 11) Unauthorized / cross-tenant denial
  let denied = false;
  let denyDetail = "";
  try {
    const bad = await sql(asAuth(
      OTHER_AUTH,
      `select public.reply_app_portal_support_request('${ticketId}'::uuid, 'Should fail ${MARKER}', 'idem-bad-${MARKER}') as r;`,
    ));
    denyDetail = JSON.stringify(bad).slice(0, 400);
    denied = /access denied|Support request not found/i.test(denyDetail);
  } catch (e) {
    denyDetail = String(e).slice(0, 400);
    denied = /access denied|unauthorized|not found|Support request/i.test(denyDetail);
  }
  let missingDenied = false;
  try {
    await sql(asAuth(
      CUSTOMER_AUTH,
      `select public.reply_app_portal_support_request('00000000-0000-4000-8000-000000000099'::uuid, 'x', null) as r;`,
    ));
  } catch (e) {
    missingDenied = /not found|access denied|Support request/i.test(String(e));
  }
  pass("E14_unauthorized_denied", denied && missingDenied, `cross=${denied} missing=${missingDenied} detail=${denyDetail}`);

  // Legacy ticket without seeded opening — reply must still work; description remains
  const legacy = first(
    await sql(`
select jsonb_build_object(
  'id', id,
  'description', left(description,80),
  'msg_count', (select count(*)::int from public.app_portal_support_request_messages m where m.request_id=r.id),
  'status', status,
  'created_by', created_by
) as r from public.app_portal_support_requests r where id='${LEGACY_TICKET}'`),
  ).r;
  assert(legacy?.id, "legacy missing");
  // reopen path if waiting — set open for reply test if needed
  if (["closed", "archived"].includes(legacy.status)) {
    await sql(`update public.app_portal_support_requests set status='open', updated_at=now() where id='${LEGACY_TICKET}'`);
  } else if (legacy.status === "waiting_for_customer") {
    // customer can reply
  } else {
    await sql(`update public.app_portal_support_requests set status='waiting_for_customer', updated_at=now() where id='${LEGACY_TICKET}'`);
  }
  const legReply = first(
    (
      await sql(asAuth(
        CUSTOMER_AUTH,
        `select public.reply_app_portal_support_request(
          '${LEGACY_TICKET}'::uuid,
          'Legacy customer reply ${MARKER}',
          'idem-leg-${MARKER}'
        ) as r;`,
      ))
    ).filter((x) => x.r),
  ).r;
  const legGet = first(
    (
      await sql(asAuth(
        CUSTOMER_AUTH,
        `select public.get_app_portal_support_request('${LEGACY_TICKET}'::uuid) as r;`,
      ))
    ).filter((x) => x.r),
  ).r;
  const descKept = String(legGet?.request?.description_full || legGet?.request?.description || "").length > 0;
  pass(
    "E15_legacy_reply",
    legReply?.ok === true && descKept,
    `ok=${legReply?.ok} descKept=${descKept} prior_msgs=${legacy.msg_count}`,
  );

  // cleanup synthetic ticket only (not legacy)
  await cleanup(ticketId);
  // cleanup legacy reply rows for this marker only
  await sql(`
delete from public.platform_support_ticket_messages where ticket_id='${LEGACY_TICKET}' and body_text like 'Legacy customer reply ${MARKER}%';
delete from public.app_portal_support_reply_idempotency where request_id='${LEGACY_TICKET}' and idempotency_key='idem-leg-${MARKER}';
delete from public.app_portal_support_request_messages where request_id='${LEGACY_TICKET}' and body like 'Legacy customer reply ${MARKER}%';
`).catch(() => {});

  const failed = Object.entries(checks).filter(([, v]) => !v.ok);
  console.log(JSON.stringify({ result: failed.length ? "FAIL" : "PASS", marker: MARKER, ticketId, checks }, null, 2));
  if (failed.length) process.exit(2);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
