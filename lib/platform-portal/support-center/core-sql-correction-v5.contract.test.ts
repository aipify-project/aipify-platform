/**
 * Local contract checks for V5 Core SQL correction candidate.
 * Does not apply SQL. Verifies required corrections are present vs HOLD V4.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { isCriticalPriority } from "./ticket-view";

const v4Path =
  "docs/platform/sql-candidates/platform_support_live_e2e_closure_v4_core_fix.sql";
const v4HoldPath =
  "docs/platform/sql-candidates/platform_support_live_e2e_closure_v4_core_fix.HOLD.sql";
const v5Path =
  "docs/platform/sql-candidates/platform_support_core_sql_correction_v5.sql";

const v4 = readFileSync(v4Path, "utf8");
const v4Hold = readFileSync(v4HoldPath, "utf8");
const v5 = readFileSync(v5Path, "utf8");

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
assert.equal(
  sha(v4),
  "7d0804d4f81580c9c5a145bd17cb1ca3d284ad74da91cbbaae6167138742e6ad",
);
assert.equal(sha(v4), sha(v4Hold), "V4 HOLD copy must match immutable V4 bytes");

// V4 defects that must NOT remain as the only assign admin check
assert.match(v4, /pa\.user_id/);
assert.doesNotMatch(v5, /pa\.user_id\s*=/);
assert.match(v5, /pa\.auth_user_id/);

// Idempotency: key table, not text+2 minute window
assert.match(v4, /interval '2 minutes'/);
assert.doesNotMatch(v5, /interval '2 minutes'/);
assert.match(v5, /app_portal_support_reply_idempotency/);
assert.match(v5, /idempotency_payload_conflict/);

// Explicit mirror mapping
assert.match(v5, /source_app_message_id/);
assert.doesNotMatch(
  v5.split("source_app_message_id")[0] + v5.split("source_app_message_id").slice(1).join(""),
  /abs\(extract\(epoch/,
);

// Timeline latest-page helper + cursor RPC
assert.match(v5, /get_platform_app_portal_support_request_timeline/);
assert.match(v5, /public_reply_sent/);
assert.match(v5, /_psv5_support_timeline_page/);

// Critical policy
assert.match(v5, /in \('critical', 'urgent'\)/);
assert.doesNotMatch(v5, /in \('critical', 'urgent', 'high'\)/);
assert.equal(isCriticalPriority("high"), false);
assert.equal(isCriticalPriority("urgent"), true);
assert.equal(isCriticalPriority("critical"), true);

// Honest errors
assert.match(v5, /diagnostic_code/);
assert.match(v5, /'internal_error'/);

// Staging-only marker + no Production apply instruction as executable
assert.match(v5, /Staging auedugihkduoaikfusqe/);
assert.match(v5, /PREPARED ONLY/);

// Operator notify + creator tenant resolve
assert.match(v5, /platform_support_operator_notifications/);
assert.match(v5, /_psv5_resolve_creator_presence_tenant/);
assert.match(v5, /organization_users/);

// Signature compose
assert.match(v5, /platform_support_get_active_signature/);
assert.match(v5, /signature_version/);

// ACL revoke pattern on replaced functions
assert.match(v5, /revoke all on function public\.platform_support_assign_ticket/);
assert.match(v5, /revoke all on function public\.reply_app_portal_support_request/);

console.log("core-sql-correction-v5.contract.test.ts: ok");
console.log("v5_sha256=", sha(v5));
