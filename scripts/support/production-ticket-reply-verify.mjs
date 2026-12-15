/**
 * Production Platform ticket-reply verify after Support feature gates YES.
 * 1) Core write-ops public reply
 * 2) Production HTTP one-shot sendSupportTransactionalEmail
 * 3) Guest token persist/session
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PRODUCTION = "qbcqoixhrvhnuwphefvw";
/** Production active super_admin (platform_admins) — Staging verify auth is not present on Production. */
const PLATFORM_AUTH = "0ebaaef8-e4f0-49ae-bfd7-13b0d5f8fabe";
const TO = "svein@bedriftsystem.no";
const OWNER_TOKEN = `YES_SUPPORT_TICKET_REPLY_PRODUCTION_VERIFY:${TO}`;
const IDEMPOTENCY_KEY = "support-ticket-reply-production-verify-1";
const MARKER = `PROD_TICKET_REPLY_VERIFY_${Date.now()}`;

function getToken() {
  if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN.trim();
  const p = path.join(os.homedir(), ".supabase", "access-token");
  if (fs.existsSync(p)) return fs.readFileSync(p, "utf8").trim();
  return execSync('security find-generic-password -s "Supabase CLI" -w 2>/dev/null', {
    encoding: "utf8",
    timeout: 5000,
  }).trim();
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
    if (attempt < 4 && /timeout|503|502/i.test(text)) {
      await new Promise((r) => setTimeout(r, attempt * 2500));
      return sql(query, attempt + 1);
    }
    throw new Error(`SQL_HTTP_${res.status}: ${text.slice(0, 4000)}`);
  }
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

async function main() {
  assert(process.env.AIPIFY_ALLOW_PRODUCTION_SQL === "1", "set AIPIFY_ALLOW_PRODUCTION_SQL=1");
  const base = (process.env.SUPPORT_TICKET_REPLY_PRODUCTION_BASE || "https://app.aipify.ai").replace(
    /\/$/,
    "",
  );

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
        'Platform ticket-reply Production verify for ${MARKER}.',
        '${MARKER}-writeops',
        null, null, false
      ) as r;`,
    ),
  );
  const reply = first(replyRows.filter((x) => x.r)).r;
  assert(reply?.ok === true && typeof reply?.id === "string", `writeops ${JSON.stringify(reply)}`);
  const platformMessageId =
    typeof reply.platform_message_id === "string" ? reply.platform_message_id : reply.id;
  const ticketNumber = `SUP-${ticketId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
  console.log("WRITEOPS_OK", platformMessageId, ticketNumber, reply.delivery_status);

  const body = JSON.stringify({
    confirm: "SEND_ONE",
    ownerToken: OWNER_TOKEN,
    to: TO,
    idempotencyKey: IDEMPOTENCY_KEY,
    ticketId,
    ticketNumber,
    messageId: platformMessageId,
    locale: "en",
    replyBody: `Platform Support public reply for ${ticketNumber}. Production ticket-reply verify ${MARKER}.`,
  });

  const url = `${base}/api/communication/support-ticket-reply-production-verify-once`;
  // Prefer vercel curl for Deployment Protection
  const tmp = "/tmp/prod-ticket-reply-http.json";
  const err = "/tmp/prod-ticket-reply-http.err";
  execSync(
    `npx --yes vercel@latest curl --yes ${JSON.stringify(url)} -- -X POST -H 'content-type: application/json' -d ${JSON.stringify(body)} > ${tmp} 2> ${err}`,
    { stdio: "inherit", cwd: ROOT },
  );
  const payload = JSON.parse(fs.readFileSync(tmp, "utf8"));
  console.log("HTTP", JSON.stringify(payload).slice(0, 2000));
  assert(payload.ok === true, `send_failed ${JSON.stringify(payload).slice(0, 800)}`);
  assert(payload.emailStatus === "sent", `emailStatus=${payload.emailStatus}`);
  assert(payload.guestTokenPersist === "persisted", `guestPersist=${payload.guestTokenPersist}`);
  assert(payload.safety?.sharedProviderSendArmed === false, "provider_arm");
  assert(payload.safety?.inboundEnabled === false, "inbound");
  assert(payload.safety?.unrelatedOutboxState === "held", "outbox");

  const opaque = String(payload.guestReplyPath || "").split("/").pop();
  assert(opaque && opaque.length >= 40, "guest_path");
  const session = first(
    await sql(`select public.get_platform_support_guest_reply_session('${opaque}') as result`),
  ).result;
  assert(session?.ok === true, `session ${JSON.stringify(session)}`);

  // Replay → expect Resend 409 / failed without second delivery invent
  execSync(
    `npx --yes vercel@latest curl --yes ${JSON.stringify(url)} -- -X POST -H 'content-type: application/json' -d ${JSON.stringify(body)} > /tmp/prod-ticket-reply-replay.json 2>/dev/null`,
    { stdio: "inherit", cwd: ROOT },
  );
  const replay = JSON.parse(fs.readFileSync("/tmp/prod-ticket-reply-replay.json", "utf8"));
  const duplicateBlocked =
    replay.ok === false && String(replay.reason || "").includes("provider_rejected:409");

  const evidence = {
    token: "YES_ACTIVATE_SUPPORT_EMAIL_FEATURE_GATES_PRODUCTION",
    environment: "production",
    coreProject: PRODUCTION,
    verifiedAtIso: new Date().toISOString(),
    namedTicket: { ticketId, ticketNumber, platformMessageId },
    email: {
      to: TO,
      providerMessageId: payload.providerMessageId,
      emailStatus: payload.emailStatus,
      guestReplyPath: payload.guestReplyPath,
      guestTokenPersist: payload.guestTokenPersist,
      from: payload.identity?.from,
      subjectExpected: payload.identity?.subjectExpected,
      duplicateBlocked409: duplicateBlocked,
    },
    safety: payload.safety,
    guestSession: session,
  };
  const out = path.join(
    ROOT,
    "docs/platform/AIPIFY_SUPPORT_TICKET_REPLY_PRODUCTION_VERIFY_RESULT.text",
  );
  fs.writeFileSync(
    out,
    [
      "AIPIFY_SUPPORT_TICKET_REPLY_PRODUCTION_VERIFY_RESULT",
      `Date: ${evidence.verifiedAtIso}`,
      "",
      JSON.stringify(evidence, null, 2),
      "",
      "END",
      "",
    ].join("\n"),
  );
  console.log("evidence_written", out, "duplicateBlocked", duplicateBlocked);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
