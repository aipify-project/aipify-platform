/**
 * Source-level contract: partner/platform seller message routes.
 * IDOR, unauthorized handling, folder restore (never hard delete), unread-count fail-closed,
 * and CSP vs tenant_commercial ledger-plane isolation. No path aliases required.
 * Run: npx tsx lib/certified-sales-partner/messages-idor.contract.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { guardCspMessagesLedgerPlane } from "./messages-plane-guard";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

const PARTNER = {
  messages: read("app/api/certified-sales-partner/messages/route.ts"),
  folder: read("app/api/certified-sales-partner/messages/folder/route.ts"),
  read: read("app/api/certified-sales-partner/messages/read/route.ts"),
  unread: read("app/api/certified-sales-partner/messages/unread-count/route.ts"),
};
const PLATFORM = {
  messages: read("app/api/platform/sellers/messages/route.ts"),
  folder: read("app/api/platform/sellers/messages/folder/route.ts"),
  read: read("app/api/platform/sellers/messages/read/route.ts"),
  unread: read("app/api/platform/sellers/messages/unread-count/route.ts"),
};

// --- Unauthorized handling: every route gates before any RPC ---------------------------------
for (const [name, src] of Object.entries(PARTNER)) {
  assert.match(src, /requirePartnersPortalApiAccess\(\)/, `partner ${name}: portal gate`);
  assert.match(src, /if \(!gate\.ok\) return gate\.response;/, `partner ${name}: returns gate response`);
  assert.ok(
    src.indexOf("requirePartnersPortalApiAccess()") < src.indexOf("callCspRpc("),
    `partner ${name}: gate precedes RPC`,
  );
}
for (const [name, src] of Object.entries(PLATFORM)) {
  assert.match(src, /guardPrivilegedPlatformApi\(supabase\)/, `platform ${name}: privileged guard`);
  assert.match(src, /if \(denied\) return denied;/, `platform ${name}: returns denial`);
  assert.ok(
    src.indexOf("guardPrivilegedPlatformApi(supabase)") < src.indexOf("callCspRpc("),
    `platform ${name}: guard precedes RPC`,
  );
}

// --- partner_id from session, never from body ------------------------------------------------
assert.match(PARTNER.messages, /resolveCspPartnerMessagesScope\(gate\.access\.userId\)/);
assert.match(PARTNER.messages, /p_partner_id:\s*scope\.partnerId/);
assert.doesNotMatch(PARTNER.messages, /p_partner_id:\s*body/);
assert.match(PARTNER.messages, /p_direction:\s*"partner_to_admin"/);
assert.match(PARTNER.messages, /!text \|\| !threadId/);
assert.match(PARTNER.messages, /p_thread_id:\s*threadId/);
assert.match(PARTNER.messages, /ownsThread/);
assert.match(PARTNER.messages, /csp_list_partner_messages/);
assert.match(PARTNER.messages, /partner_not_active/);
assert.doesNotMatch(PARTNER.messages, /p_direction:\s*body/);
assert.match(PARTNER.messages, /body\?\.partner_id[\s\S]{0,200}!==\s*scope\.partnerId[\s\S]{0,120}forbidden/);
// Partner GET never accepts a partner_id filter (platform-only capability).
const partnerGet = PARTNER.messages.slice(0, PARTNER.messages.indexOf("/**\n * Partner reply"));
assert.doesNotMatch(partnerGet, /partner_id/);
assert.doesNotMatch(partnerGet, /p_partner_id/);
// Partner mark-read / folder / unread never take a partner id from the client.
for (const name of ["folder", "read", "unread"] as const) {
  assert.doesNotMatch(PARTNER[name], /p_partner_id/, `partner ${name}: no client partner id`);
}
// Platform admin direction is fixed; partner role cannot be impersonated via body.
assert.match(PLATFORM.messages, /p_direction:\s*"admin_to_partner"/);
assert.doesNotMatch(PLATFORM.messages, /p_direction:\s*body/);

// --- Folder routes: archive/trash/restore only, never hard delete ----------------------------
for (const [label, src] of [["partner", PARTNER.folder], ["platform", PLATFORM.folder]] as const) {
  assert.match(src, /csp_set_partner_message_folder/, `${label} folder: set RPC`);
  assert.match(src, /csp_restore_partner_message_folder/, `${label} folder: restore RPC`);
  assert.match(src, /body\?\.restore === true/, `${label} folder: restore flag`);
  assert.match(src, /new Set\(\["inbox", "sent", "archive", "trash"\]\)/, `${label} folder: allowlist`);
  assert.match(src, /\.slice\(0, 100\)/, `${label} folder: bounded ids`);
  assert.doesNotMatch(src, /\.delete\(|DELETE\s+FROM|csp_delete_|hard_delete|purge/i, `${label} folder: no hard delete`);
  assert.match(src, /never hard-deletes/i, `${label} folder: documented contract`);
}
for (const [label, src] of Object.entries({ ...PARTNER, ...PLATFORM })) {
  assert.doesNotMatch(src, /\.from\("csp_partner_messages"\)[\s\S]{0,80}\.delete\(/, `${label}: no table delete`);
}

// --- Unread-count routes: never invent 0 on failure paths ------------------------------------
for (const [label, src] of [["partner", PARTNER.unread], ["platform", PLATFORM.unread]] as const) {
  assert.match(src, /if \(!result\.ready\)[\s\S]{0,200}failClosedJson\(result\)/, `${label} unread: fail-closed`);
  assert.match(src, /data\.found === false/, `${label} unread: found=false handled`);
  assert.match(src, /invalid_unread_payload/, `${label} unread: invalid payload rejected`);
  assert.match(src, /unread_count_failed/, `${label} unread: catch path`);
  assert.doesNotMatch(src, /unread_count:\s*0\b/, `${label} unread: never literal 0`);
  assert.doesNotMatch(src, /\?\?\s*0\b|\|\|\s*0\b/, `${label} unread: no 0 fallback`);
  assert.doesNotMatch(src, /Number\(data\.unread_count\s*(\?\?|\|\|)/, `${label} unread: no coerced default`);

  // Every failure response carries found:false and no unread_count key.
  const failureResponses = src
    .split("NextResponse.json(")
    .slice(1)
    .map((chunk) => chunk.slice(0, chunk.indexOf("NO_STORE") + 8))
    .filter((chunk) => /\bstatus\b/.test(chunk) && !chunk.startsWith("closed.body"));
  assert.ok(failureResponses.length >= 3, `${label} unread: failure responses present`);
  for (const response of failureResponses) {
    assert.match(response, /found:\s*false/, `${label} unread: failure has found:false → ${response}`);
    assert.doesNotMatch(response, /\bunread_count\s*:/, `${label} unread: failure has no count → ${response}`);
  }
  // The only success response is guarded by a finite, non-negative check.
  assert.match(src, /!Number\.isFinite\(count\) \|\| count < 0/, `${label} unread: finite check`);
  assert.match(src, /unread_count:\s*Math\.floor\(count\)/, `${label} unread: floors proven count`);
}
assert.match(PLATFORM.unread, /error === "unauthorized" \? 401 : error === "forbidden" \? 403/);
assert.match(PARTNER.unread, /partner_not_active/);

// --- CSP vs tenant_commercial isolation (fail closed) ----------------------------------------
for (const [label, src] of [["partner messages", PARTNER.messages], ["partner folder", PARTNER.folder]] as const) {
  assert.match(src, /guardCspMessagesLedgerPlane\(/, `${label}: plane guard wired`);
  assert.ok(src.indexOf("guardCspMessagesLedgerPlane(") < src.indexOf("callCspRpc("), `${label}: guard precedes RPC`);
}
assert.equal((PARTNER.messages.match(/guardCspMessagesLedgerPlane\(/g) ?? []).length, 2, "GET + POST both guarded");

assert.deepEqual(guardCspMessagesLedgerPlane(undefined), { ok: true });
assert.deepEqual(guardCspMessagesLedgerPlane(null), { ok: true });
assert.deepEqual(guardCspMessagesLedgerPlane("csp_aipify"), { ok: true });
assert.deepEqual(guardCspMessagesLedgerPlane("tenant_commercial"), {
  ok: false,
  status: 403,
  error: "aipify_program_mixed_with_tenant",
});
assert.deepEqual(guardCspMessagesLedgerPlane("something_else"), {
  ok: false,
  status: 400,
  error: "invalid_ledger_plane",
});

console.log("messages-idor.contract.test.ts: ok");
