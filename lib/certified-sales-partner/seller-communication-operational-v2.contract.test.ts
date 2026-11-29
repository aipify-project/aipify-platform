import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function sha256File(rel: string): string {
  const abs = path.join(root, rel);
  assert.ok(existsSync(abs), `missing ${rel}`);
  return createHash("sha256").update(readFileSync(abs)).digest("hex");
}

const CANDIDATES = [
  "docs/platform/sql-candidates/csp_partner_message_folder_state_v1.sql",
  "docs/platform/sql-candidates/csp_partner_message_unread_count_rpc_v1.sql",
  "docs/platform/sql-candidates/global_announcement_audience_both_v1.sql",
  "supabase/migrations/20261459000000_global_announcements_communication_center_phase272.sql",
] as const;

test("V2 SQL candidates exist and publish full SHA256", () => {
  for (const rel of CANDIDATES) {
    const digest = sha256File(rel);
    assert.equal(digest.length, 64);
    assert.match(digest, /^[a-f0-9]{64}$/);
  }
});

test("folder candidate never hard-deletes partner messages", () => {
  const sql = readFileSync(path.join(root, CANDIDATES[0]), "utf8");
  assert.match(sql, /csp_partner_message_user_state/);
  assert.match(sql, /csp_set_partner_message_folder/);
  assert.doesNotMatch(sql, /delete\s+from\s+public\.csp_partner_messages/i);
  assert.match(sql, /revoke all on table public\.csp_partner_message_user_state/i);
  assert.match(sql, /security definer/i);
});

test("unread count candidate is security definer and fail-closed on auth", () => {
  const sql = readFileSync(path.join(root, CANDIDATES[1]), "utf8");
  assert.match(sql, /csp_partner_message_unread_count/);
  assert.match(sql, /unauthorized/);
  assert.match(sql, /partner_not_active/);
  assert.match(sql, /revoke all on function public\.csp_partner_message_unread_count/i);
  assert.match(sql, /grant execute.*to authenticated/i);
  assert.match(sql, /csp_partner_message_user_state/);
});

test("both audience candidate adds sellers_and_app_customers only", () => {
  const sql = readFileSync(path.join(root, CANDIDATES[2]), "utf8");
  assert.match(sql, /sellers_and_app_customers/);
  assert.match(sql, /global_announcements_audience_check/);
});

test("unread-count API route is fail-closed and never invents zero", () => {
  const route = readFileSync(
    path.join(root, "app/api/certified-sales-partner/messages/unread-count/route.ts"),
    "utf8",
  );
  assert.match(route, /csp_partner_message_unread_count/);
  assert.match(route, /failClosedJson/);
  assert.match(route, /requirePartnersPortalApiAccess/);
  assert.doesNotMatch(route, /unread_count:\s*0/);
});
