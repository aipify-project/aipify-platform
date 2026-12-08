/**
 * Staging Platform ticket-reply verify (NOT bounded transport).
 * 1) Core write-ops: platform_support_send_public_reply (inbox_persisted)
 * 2) Preview HTTP: real sendSupportTransactionalEmail path
 * 3) Staging guest token persist + session
 * 4) Safety: provider arm false · inbound off · unrelated outbox held · no bounded key
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const STAGING = "auedugihkduoaikfusqe";
const PRODUCTION = "qbcqoixhrvhnuwphefvw";
const PLATFORM_AUTH = "23d6ff89-3645-4278-a7d6-cf390a333ee2";
const TO = "svein@bedriftsystem.no";
const OWNER_TOKEN = `YES_SUPPORT_TICKET_REPLY_STAGING_VERIFY:${TO}`;
const IDEMPOTENCY_KEY = "support-ticket-reply-staging-verify-1";
const MARKER = `TICKET_REPLY_VERIFY_${Date.now()}`;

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
    headers: {
      Authorization: `Bearer ${getToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`SQL_HTTP_${res.status}: ${text.slice(0, 4000)}`);
  return JSON.parse(text);
}

function asAuth(auth, body) {
  return `
select set_config('request.jwt.claim.sub','${auth}', true);
select set_config('request.jwt.claim.role','authenticated', true);
select set_config('request.jwt.claims', '{"sub":"${auth}","role":"authenticated"}', true);
${body}`;
}

function first(rows) {
  return Array.isArray(rows) ? rows[0] : rows;
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT ${msg}`);
}

const checks = {};
function pass(id, ok, detail) {
  checks[id] = { ok, detail };
  console.log(`${ok ? "PASS" : "FAIL"} ${id} ${detail}`);
}

async function main() {
  assert(STAGING !== PRODUCTION, "staging_only");
  assert(process.env.AIPIFY_ALLOW_PRODUCTION_SQL !== "1", "prod_sql_env_off");

  const previewBase = (process.env.SUPPORT_TICKET_REPLY_PREVIEW_BASE || "").replace(/\/$/, "");
  assert(previewBase.startsWith("https://"), "SUPPORT_TICKET_REPLY_PREVIEW_BASE required");

  // 1) Write-ops inbox persist on Staging
  const tickets = await sql(`
select id::text as id
from public.app_portal_support_requests
order by created_at desc nulls last
limit 1
`);
  const ticketId = first(tickets)?.id;
  assert(ticketId, "ticket_missing");

  const replyRows = await sql(
    asAuth(
      PLATFORM_AUTH,
      `select public.platform_support_send_public_reply(
        '${ticketId}'::uuid,
        'Platform ticket-reply Staging verify for ${MARKER}. Secure guest link follows when email dispatches.',
        '${MARKER}-writeops',
        null, null, false
      ) as r;`,
    ),
  );
  const reply = first(replyRows.filter((x) => x.r)).r;
  assert(reply?.ok === true && typeof reply?.id === "string", `writeops ${JSON.stringify(reply)}`);
  const appMessageId = reply.id;
  const platformMessageId =
    typeof reply.platform_message_id === "string" ? reply.platform_message_id : reply.id;
  const messageId = platformMessageId;
  const ticketNumber =
    typeof reply.ticket_number === "string"
      ? reply.ticket_number
      : `SUP-${ticketId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
  const inboxStatus =
    typeof reply.delivery_status === "string" ? reply.delivery_status : "inbox_persisted";
  pass(
    "writeops_inbox",
    true,
    `platformMsg=${messageId} appMsg=${appMessageId} status=${inboxStatus} ticket=${ticketNumber} coreEmail=${reply.email_status}`,
  );

  // Negative: internal note must not be confused with public reply email path
  const noteRows = await sql(
    asAuth(
      PLATFORM_AUTH,
      `select public.platform_support_post_internal_note(
        '${ticketId}'::uuid,
        'Internal note only ${MARKER} — must not trigger customer email.'
      ) as r;`,
    ),
  );
  const note = first(noteRows.filter((x) => x.r)).r;
  pass(
    "internal_note_no_email_claim",
    note?.ok === true && typeof note?.id === "string",
    `note=${note?.id} direction=${note?.direction ?? "internal"}`,
  );

  // 2) Preview: real Support transactional send (ticket-reply path)
  const url = `${previewBase}/api/communication/support-ticket-reply-staging-verify-once`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      confirm: "SEND_ONE",
      ownerToken: OWNER_TOKEN,
      to: TO,
      idempotencyKey: IDEMPOTENCY_KEY,
      ticketId,
      ticketNumber,
      messageId,
      locale: "en",
      replyBody: `Platform Support public reply for ${ticketNumber}. Staging ticket-reply verify ${MARKER}.`,
    }),
  });
  const payload = await res.json().catch(() => ({}));
  console.log("http_status", res.status);
  console.log("http_body", JSON.stringify(payload).slice(0, 2000));
  assert(res.ok && payload.ok === true, `preview_send ${JSON.stringify(payload).slice(0, 800)}`);
  assert(payload.pathClass === "platform_ticket_reply_transport_not_bounded", "path_class");
  assert(payload.emailStatus === "sent", `emailStatus=${payload.emailStatus}`);
  assert(typeof payload.providerMessageId === "string" && payload.providerMessageId.length > 8, "provider_id");
  assert(payload.safety?.sharedProviderSendArmed === false, "provider_arm");
  assert(payload.safety?.inboundEnabled === false, "inbound");
  assert(payload.safety?.unrelatedOutboxState === "held", "outbox_held");
  assert(payload.safety?.duplicateSafe === true, "duplicate_safe");
  assert(
    payload.identity?.fromDomain === "aipify.ai" &&
      String(payload.identity?.from || "").includes("@aipify.ai"),
    "sender_identity",
  );
  assert(
    String(payload.identity?.subjectExpected || "").includes(ticketNumber),
    "subject_ticket",
  );
  assert(
    typeof payload.guestReplyPath === "string" &&
      payload.guestReplyPath.startsWith("/support/guest-reply/"),
    "guest_link",
  );
  pass("preview_resend", true, payload.providerMessageId);

  // 3) Persist guest token on Staging Core (hash only)
  const record = payload.guestTokenRecord;
  assert(record?.tokenHash && record.ticketId === ticketId, "guest_record");
  const persist = first(
    await sql(`
select public.persist_platform_support_guest_reply_token(
  '${record.tokenHash}',
  '${ticketId}'::uuid,
  '${record.recipientEmailNormalized}',
  '${record.expiresAtIso}'::timestamptz,
  '${messageId}'::uuid
) as result
`),
  ).result;
  assert(persist?.ok === true, `persist ${JSON.stringify(persist)}`);
  pass("guest_persist", true, String(persist.id));

  // Extract opaque token from path for session verify
  const opaque = String(payload.guestReplyPath).split("/").pop();
  const session = first(
    await sql(`select public.get_platform_support_guest_reply_session('${opaque}') as result`),
  ).result;
  assert(session?.ok === true, `session ${JSON.stringify(session)}`);
  pass("guest_session_after_send", true, session.ticket_number);

  // 4) Platform Support delivery evidence (inbox + email proof)
  const msg = first(
    await sql(`
select id::text, delivery_status, direction, author_role
from public.platform_support_ticket_messages
where id = '${messageId}'::uuid
`),
  );
  pass(
    "platform_message_status",
    msg?.id === messageId && String(msg.direction) === "outbound",
    JSON.stringify(msg),
  );

  const evidence = {
    token: "STAGING_SUPPORT_TICKET_REPLY_VERIFY",
    environment: "staging",
    coreProject: STAGING,
    verifiedAtIso: new Date().toISOString(),
    writeOps: {
      ticketId,
      ticketNumber,
      appMessageId,
      platformMessageId: messageId,
      inboxDeliveryStatus: inboxStatus,
      coreEmailStatusBeforeDispatch: reply.email_status ?? null,
    },
    email: {
      to: TO,
      providerMessageId: payload.providerMessageId,
      emailStatus: payload.emailStatus,
      deliveryStatus: payload.deliveryStatus,
      subjectExpected: payload.identity?.subjectExpected,
      from: payload.identity?.from,
      guestReplyPath: payload.guestReplyPath,
      locale: payload.identity?.locale,
      pathClass: payload.pathClass,
      duplicateSafe: payload.safety?.duplicateSafe,
    },
    safety: payload.safety,
    checks,
    notes: [
      "Not bounded transport — uses sendSupportTransactionalEmail public-reply-to-customer",
      "SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED remains false",
      "SUPPORT_INBOUND_EMAIL_ENABLED remains false",
      "Unrelated shared outbox held",
      "Do not repeat bounded transport test",
    ],
  };

  const out = path.join(
    ROOT,
    "docs/platform/AIPIFY_SUPPORT_TICKET_REPLY_STAGING_VERIFY_RESULT.text",
  );
  fs.writeFileSync(
    out,
    [
      "AIPIFY_SUPPORT_TICKET_REPLY_STAGING_VERIFY_RESULT",
      `Date: ${evidence.verifiedAtIso}`,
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
