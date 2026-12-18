/**
 * Staging-only: one seller-invite email via YES_SP_SELLER_INVITE_EMAIL_TRANSPORT_STAGING.
 * Creates invitation on Staging Core, sends partner_invited to allowlisted mailbox,
 * polls Resend last_event. Does not claim inbox receipt without separate mailbox proof.
 *
 * Usage:
 *   AIPIFY_CORE_ENV=staging \
 *   AIPIFY_STAGING_MERCHANT_GATES=1 \
 *   SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED=true \
 *   SALES_PARTNER_INVITE_EMAIL_TRANSPORT_STAGING=true \
 *   RESEND_API_KEY=… \
 *   node scripts/staging/sp-seller-invite-email-transport-once.mjs
 */
import { createHash, randomBytes } from "node:crypto";
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const STAGING = "auedugihkduoaikfusqe";
const AUTH = "16649acd-2e18-49b8-965d-1cb10c54f6a3";
const TO = (
  process.env.SALES_PARTNER_INVITE_STAGING_ALLOWED_RECIPIENT || "svein@bedriftsystem.no"
)
  .trim()
  .toLowerCase();
const APP_ORIGIN = (
  process.env.SP_INVITE_STAGING_APP_ORIGIN || "https://app.aipify.ai"
).replace(/\/$/, "");
const MARKER = `SP_INVITE_STG_${Date.now()}`;
const RESEND_EMAILS_URL = "https://api.resend.com/emails";
const FROM = "Aipify Group AS <partners@aipify.ai>";

function getSupabaseToken() {
  if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN.trim();
  const p = path.join(os.homedir(), ".supabase", "access-token");
  if (fs.existsSync(p)) return fs.readFileSync(p, "utf8").trim();
  return execSync('security find-generic-password -s "Supabase CLI" -w 2>/dev/null', {
    encoding: "utf8",
    timeout: 5000,
  }).trim();
}

function getResendKey() {
  if (process.env.RESEND_API_KEY?.trim()) return process.env.RESEND_API_KEY.trim();
  try {
    return execSync('security find-generic-password -s "RESEND_API_KEY" -w 2>/dev/null', {
      encoding: "utf8",
      timeout: 5000,
    }).trim();
  } catch {
    return "";
  }
}

async function sql(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${STAGING}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getSupabaseToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`SQL_HTTP_${res.status}: ${text.slice(0, 2000)}`);
  return JSON.parse(text);
}

function asAuth(body) {
  return `
select set_config('request.jwt.claim.sub','${AUTH}', true);
select set_config('request.jwt.claim.role','authenticated', true);
select set_config('request.jwt.claims', '{"sub":"${AUTH}","role":"authenticated"}', true);
${body}`;
}

function assertArmed() {
  const core = (process.env.AIPIFY_CORE_ENV ?? "").toLowerCase();
  if (core !== "staging") throw new Error("AIPIFY_CORE_ENV_must_be_staging");
  if (process.env.AIPIFY_STAGING_MERCHANT_GATES !== "1") {
    throw new Error("AIPIFY_STAGING_MERCHANT_GATES_must_be_1");
  }
  if (process.env.SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED !== "true") {
    throw new Error("SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED_must_be_true");
  }
  if (process.env.SALES_PARTNER_INVITE_EMAIL_TRANSPORT_STAGING !== "true") {
    throw new Error("SALES_PARTNER_INVITE_EMAIL_TRANSPORT_STAGING_must_be_true");
  }
}

function pass(id, ok, detail) {
  console.log(`${ok ? "PASS" : "FAIL"}\t${id}\t${typeof detail === "string" ? detail : JSON.stringify(detail)}`);
  return ok;
}

async function fetchResendStatus(apiKey, providerId) {
  const res = await fetch(`${RESEND_EMAILS_URL}/${encodeURIComponent(providerId)}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) return { ok: false, error: json?.message || `http_${res.status}` };
  return {
    ok: true,
    lastEvent: typeof json?.last_event === "string" ? json.last_event : null,
    subject: typeof json?.subject === "string" ? json.subject : null,
    to: Array.isArray(json?.to) ? json.to : null,
    from: typeof json?.from === "string" ? json.from : null,
  };
}

async function main() {
  assertArmed();
  const transportUrl = (process.env.SP_INVITE_STAGING_TRANSPORT_URL || "").replace(/\/$/, "");
  const apiKey = getResendKey();

  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const idem = `invite-email-transport-${Date.now()}`;

  const createRows = await sql(
    asAuth(`
select public.create_sales_partner_seller_invitation(
  '${TO}',
  'Staging Invitee',
  '${MARKER} personal note',
  '${tokenHash}',
  '${idem}'
) as r;`),
  );
  const create = createRows.find((r) => r.r)?.r;
  if (!pass("CREATE_INVITE", create?.ok === true && create?.persisted === true, create)) {
    process.exitCode = 1;
    return;
  }
  const invitationId = create.invitation_id;
  const acceptUrl = `${APP_ORIGIN}/app/sales-partner/invite/accept?token=${encodeURIComponent(rawToken)}`;

  let providerId = null;
  let subject = null;
  let status = { ok: false, lastEvent: null };

  if (transportUrl) {
    // Prefer Preview route (has RESEND secret). Local script only creates Core invite.
    const sendRes = await fetch(
      `${transportUrl}/api/app/sales-partner/sellers/invite/staging-transport-once`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerToken: `YES_SP_SELLER_INVITE_EMAIL_TRANSPORT_STAGING:${TO}`,
          confirm: "SEND_ONE",
          to: TO,
          invitationId,
          rawToken,
          locale: "en",
          companyName: "Staging Recruiting Company",
          programName: "Sales Partner",
          personalMessage: `${MARKER} personal note`,
        }),
      },
    );
    const sendJson = await sendRes.json().catch(() => null);
    if (
      !pass(
        "PREVIEW_TRANSPORT",
        sendRes.ok && sendJson?.ok === true && typeof sendJson?.send?.providerId === "string",
        sendJson,
      )
    ) {
      process.exitCode = 1;
      return;
    }
    providerId = sendJson.send.providerId;
    subject = sendJson.send.subject;
    status = {
      ok: true,
      lastEvent: sendJson.resendStatus?.lastEvent ?? null,
      subject: sendJson.resendStatus?.subject ?? subject,
      to: sendJson.resendStatus?.to ?? [TO],
      from: sendJson.resendStatus?.from ?? null,
    };
  } else {
    if (!apiKey) throw new Error("RESEND_API_KEY_missing_or_set_SP_INVITE_STAGING_TRANSPORT_URL");
    subject = `[Staging] You are invited to sell with Aipify (${MARKER})`;
    const html = `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#111">
<p>You have been invited to join a Sales Partner program.</p>
<p>${MARKER} personal note</p>
<p><a href="${acceptUrl}">Accept invitation</a></p>
<p style="color:#666;font-size:12px">invitation_id=${invitationId} · Staging only · Aipify Group AS</p>
</body></html>`;
    const text = `Accept invitation: ${acceptUrl}\n${MARKER}\ninvitation_id=${invitationId}`;
    const idempotencyKey = createHash("sha256")
      .update(["sp_seller_invite_staging_v1", invitationId, TO, tokenHash].join("|"))
      .digest("hex")
      .slice(0, 32);
    const sendRes = await fetch(RESEND_EMAILS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: FROM,
        to: [TO],
        subject,
        html,
        text,
        reply_to: "partners@aipify.ai",
      }),
    });
    const sendJson = await sendRes.json().catch(() => null);
    if (!pass("RESEND_ACCEPT", sendRes.ok && typeof sendJson?.id === "string", sendJson)) {
      process.exitCode = 1;
      return;
    }
    providerId = sendJson.id;
    await new Promise((r) => setTimeout(r, 2500));
    status = await fetchResendStatus(apiKey, providerId);
    if (status.ok && (!status.lastEvent || status.lastEvent === "queued")) {
      await new Promise((r) => setTimeout(r, 4000));
      status = await fetchResendStatus(apiKey, providerId);
    }
    pass("RESEND_STATUS", status.ok === true, status);
  }

  const evidence = {
    marker: MARKER,
    invitation_id: invitationId,
    provider_id: providerId,
    to: TO,
    subject,
    accept_path: "/app/sales-partner/invite/accept",
    accept_url_has_token: acceptUrl.includes("token="),
    resend_last_event: status.ok ? status.lastEvent : null,
    transport_url: transportUrl || null,
    inbox_receipt_verified: false,
    note: "Set inbox_receipt_verified after mailbox proof (Mail/IMAP). Resend acceptance alone is insufficient.",
    at: new Date().toISOString(),
  };
  const outPath = path.join(ROOT, "scripts/staging/sp-seller-invite-email-transport-evidence.json");
  fs.writeFileSync(outPath, JSON.stringify(evidence, null, 2));
  // Payload for Preview transport without printing raw token to stdout.
  const payloadPath = path.join(ROOT, "scripts/staging/sp-seller-invite-email-transport-payload.json");
  fs.writeFileSync(
    payloadPath,
    JSON.stringify(
      {
        to: TO,
        invitationId,
        rawToken,
        locale: "en",
        companyName: "Staging Recruiting Company",
        programName: "Sales Partner",
        personalMessage: `${MARKER} personal note`,
        marker: MARKER,
      },
      null,
      2,
    ),
  );
  console.log(`evidence=${outPath}`);
  console.log(`payload=${payloadPath}`);
  console.log(`MARKER=${MARKER}`);
  console.log(`provider_id=${providerId}`);
  console.log(`invitation_id=${invitationId}`);
}

main().catch((err) => {
  console.error("FATAL", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
