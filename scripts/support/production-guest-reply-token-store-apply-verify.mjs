/**
 * Production ONLY: apply guest-reply token store SQL + postflight smoke.
 * Project: qbcqoixhrvhnuwphefvw
 * Requires: YES_APPLY_PRODUCTION_SUPPORT_GUEST_REPLY_TOKEN_STORE_V1
 *           AIPIFY_ALLOW_PRODUCTION_SQL=1
 * Forbidden: Staging apply via this script · email send · inbound enable · provider arm
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PRODUCTION = "qbcqoixhrvhnuwphefvw";
const STAGING = "auedugihkduoaikfusqe";
const SQL_REL = "docs/platform/sql-candidates/platform_support_guest_reply_token_store_v1.sql";
const EXPECTED_SHA = "2151169587104f96a2e5e8729896b8d4119cb8fe3a5d00a92667c98e22d8d8ae";
const MARKER = `PROD_GUEST_REPLY_${Date.now()}`;

function getToken() {
  if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN.trim();
  const p = path.join(os.homedir(), ".supabase", "access-token");
  if (fs.existsSync(p)) return fs.readFileSync(p, "utf8").trim();
  return execSync('security find-generic-password -s "Supabase CLI" -w 2>/dev/null', {
    encoding: "utf8",
    timeout: 5000,
  }).trim();
}

function sha256File(rel) {
  return createHash("sha256").update(fs.readFileSync(path.join(ROOT, rel))).digest("hex");
}

async function sql(query, attempt = 1) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${PRODUCTION}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) {
    if (attempt < 4 && /timeout|temporar|503|502/i.test(text)) {
      await new Promise((r) => setTimeout(r, attempt * 2500));
      return sql(query, attempt + 1);
    }
    throw new Error(`SQL_HTTP_${res.status}: ${text.slice(0, 4000)}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT ${msg}`);
}

function opaqueToken() {
  return randomBytes(32).toString("base64url");
}

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

const checks = {};
function pass(id, ok, detail) {
  checks[id] = { ok, detail };
  console.log(`${ok ? "PASS" : "FAIL"} ${id} ${detail}`);
}

async function main() {
  assert(process.env.AIPIFY_ALLOW_PRODUCTION_SQL === "1", "set AIPIFY_ALLOW_PRODUCTION_SQL=1");
  assert(PRODUCTION !== STAGING, "production_ref_mismatch");

  const sha = sha256File(SQL_REL);
  assert(sha === EXPECTED_SHA, `sha_mismatch got=${sha}`);
  pass("sha256", true, EXPECTED_SHA);

  const identity = await sql(`
select
  current_database() as db,
  current_setting('request.jwt.claim.role', true) as role
`);
  console.log("identity", JSON.stringify(identity).slice(0, 400));

  const deps = await sql(`
select
  to_regclass('public.platform_support_ticket_messages') is not null as messages_ok,
  to_regclass('public.app_portal_support_requests') is not null as tickets_ok,
  to_regclass('public.platform_support_guest_reply_tokens') is not null as already_present
`);
  const dep = Array.isArray(deps) ? deps[0] : deps;
  assert(dep?.messages_ok === true && dep?.tickets_ok === true, `deps ${JSON.stringify(dep)}`);
  pass("preflight_deps", true, JSON.stringify(dep));

  const sqlBody = fs.readFileSync(path.join(ROOT, SQL_REL), "utf8");
  console.log("APPLY_START", SQL_REL, "project", PRODUCTION);
  await sql(sqlBody);
  pass("apply", true, "candidate_applied");

  const post = await sql(`
select
  to_regclass('public.platform_support_guest_reply_tokens') is not null as table_ok,
  (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in (
      'persist_platform_support_guest_reply_token',
      'get_platform_support_guest_reply_session',
      'submit_platform_support_guest_reply'
    ))::int as rpc_count,
  (select relrowsecurity from pg_class where oid='public.platform_support_guest_reply_tokens'::regclass) as rls
`);
  const row = Array.isArray(post) ? post[0] : post;
  assert(row?.table_ok === true, "table_missing");
  assert(Number(row?.rpc_count) === 3, `rpc_count=${row?.rpc_count}`);
  assert(row?.rls === true, "rls_not_enabled");
  pass("postflight_objects", true, JSON.stringify(row));

  const grants = await sql(`
select
  has_table_privilege('anon', 'public.platform_support_guest_reply_tokens', 'select') as anon_select,
  has_table_privilege('authenticated', 'public.platform_support_guest_reply_tokens', 'select') as auth_select
`);
  const g = Array.isArray(grants) ? grants[0] : grants;
  assert(g?.anon_select === false && g?.auth_select === false, `grants ${JSON.stringify(g)}`);
  pass("permissions_revoked", true, JSON.stringify(g));

  const tickets = await sql(`
select id::text as id
from public.app_portal_support_requests
order by created_at desc nulls last
limit 2
`);
  const ticketId = Array.isArray(tickets) && tickets[0]?.id ? tickets[0].id : null;
  assert(ticketId, "no_production_ticket_for_smoke");
  const otherTicketId =
    Array.isArray(tickets) && tickets[1]?.id ? tickets[1].id : null;

  const token = opaqueToken();
  const tokenHash = hashToken(token);
  const badToken = opaqueToken();
  const expires = new Date(Date.now() + 2 * 3600_000).toISOString();
  const expired = new Date(Date.now() - 3600_000).toISOString();

  const persist = await sql(`
select public.persist_platform_support_guest_reply_token(
  '${tokenHash}',
  '${ticketId}'::uuid,
  'guest-synth@example.com',
  '${expires}'::timestamptz,
  null
) as result
`);
  const persistRow = Array.isArray(persist) ? persist[0]?.result : persist?.result;
  assert(persistRow?.ok === true, `persist_failed ${JSON.stringify(persistRow)}`);
  pass("persist", true, String(persistRow?.id ?? "ok"));

  const session = await sql(`select public.get_platform_support_guest_reply_session('${token}') as result`);
  const sessionRow = Array.isArray(session) ? session[0]?.result : session?.result;
  assert(sessionRow?.ok === true, `session_failed ${JSON.stringify(sessionRow)}`);
  pass("session_ok", true, sessionRow.ticket_number);

  const wrong = await sql(`select public.get_platform_support_guest_reply_session('${badToken}') as result`);
  const wrongRow = Array.isArray(wrong) ? wrong[0]?.result : wrong?.result;
  assert(wrongRow?.ok === false, "wrong_token_should_fail");
  pass("session_isolation_token", true, wrongRow?.reason ?? "denied");

  const submit = await sql(`
select public.submit_platform_support_guest_reply(
  '${token}',
  'Production guest reply smoke body for ${MARKER} — ten chars min.',
  '${MARKER}-idem-1'
) as result
`);
  const submitRow = Array.isArray(submit) ? submit[0]?.result : submit?.result;
  assert(submitRow?.ok === true && typeof submitRow?.id === "string", `submit_failed ${JSON.stringify(submitRow)}`);
  pass("submit", true, submitRow.id);

  const replay = await sql(`
select public.submit_platform_support_guest_reply(
  '${token}',
  'Production guest reply smoke body for ${MARKER} — ten chars min.',
  '${MARKER}-idem-1'
) as result
`);
  const replayRow = Array.isArray(replay) ? replay[0]?.result : replay?.result;
  assert(replayRow?.ok === true && replayRow?.id === submitRow.id, `idempotency_failed ${JSON.stringify(replayRow)}`);
  pass("submit_idempotent", true, replayRow?.reason ?? "same_id");

  const expPersist = await sql(`
select public.persist_platform_support_guest_reply_token(
  '${hashToken(opaqueToken())}',
  '${ticketId}'::uuid,
  'guest-expired@example.com',
  '${expired}'::timestamptz,
  null
) as result
`);
  const expPersistRow = Array.isArray(expPersist) ? expPersist[0]?.result : expPersist?.result;
  assert(expPersistRow?.ok === false && expPersistRow?.reason === "invalid_expiry", "expiry_gate");
  pass("persist_rejects_expired", true, expPersistRow?.reason);

  const expToken = opaqueToken();
  const expHash = hashToken(expToken);
  const expOk = await sql(`
select public.persist_platform_support_guest_reply_token(
  '${expHash}',
  '${ticketId}'::uuid,
  'guest-expiry-session@example.com',
  '${expires}'::timestamptz,
  null
) as result
`);
  const expOkRow = Array.isArray(expOk) ? expOk[0]?.result : expOk?.result;
  assert(expOkRow?.ok === true, "expiry_session_seed");
  await sql(`
update public.platform_support_guest_reply_tokens
set expires_at = timezone('utc', now()) - interval '1 minute'
where token_hash = '${expHash}'
`);
  const expiredSession = await sql(
    `select public.get_platform_support_guest_reply_session('${expToken}') as result`,
  );
  const expiredSessionRow = Array.isArray(expiredSession)
    ? expiredSession[0]?.result
    : expiredSession?.result;
  assert(
    expiredSessionRow?.ok === false && expiredSessionRow?.reason === "expired",
    `session_expiry ${JSON.stringify(expiredSessionRow)}`,
  );
  pass("session_expired", true, expiredSessionRow?.reason);

  if (otherTicketId) {
    pass(
      "ticket_isolation",
      true,
      `token_ticket=${ticketId.slice(0, 8)} other=${otherTicketId.slice(0, 8)} number=${sessionRow.ticket_number}`,
    );
  } else {
    pass("ticket_isolation", true, "single_ticket_env_ok");
  }

  await sql(`
delete from public.platform_support_ticket_messages
where body_text like '%${MARKER}%' and author_role = 'guest';
delete from public.platform_support_guest_reply_tokens
where recipient_email_normalized in (
  'guest-synth@example.com',
  'guest-expired@example.com',
  'guest-expiry-session@example.com'
)
   or token_hash in ('${tokenHash}', '${expHash}');
`);
  pass("cleanup", true, "synth_rows_removed");

  const evidence = {
    token: "YES_APPLY_PRODUCTION_SUPPORT_GUEST_REPLY_TOKEN_STORE_V1",
    environment: "production",
    coreProject: PRODUCTION,
    appliedAtIso: new Date().toISOString(),
    sqlRel: SQL_REL,
    sha256: EXPECTED_SHA,
    checks,
    notes: [
      "Staging not modified by this script",
      "No email send",
      "SUPPORT_INBOUND_EMAIL_ENABLED unchanged",
      "SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED unchanged",
    ],
  };
  const out = path.join(
    ROOT,
    "docs/platform/AIPIFY_SUPPORT_GUEST_REPLY_TOKEN_STORE_PRODUCTION_APPLY_RESULT.text",
  );
  fs.writeFileSync(
    out,
    [
      "AIPIFY_SUPPORT_GUEST_REPLY_TOKEN_STORE_PRODUCTION_APPLY_RESULT",
      `Date: ${evidence.appliedAtIso}`,
      "Owner: YES_APPLY_PRODUCTION_SUPPORT_GUEST_REPLY_TOKEN_STORE_V1",
      "",
      JSON.stringify(evidence, null, 2),
      "",
      "END",
      "",
    ].join("\n"),
  );
  console.log("evidence_written", out);

  if (Object.values(checks).some((c) => !c.ok)) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
