/**
 * Local contract checks for V6 Core SQL security final closure candidate.
 * Does not apply SQL. Verifies P0 ACL + integrity corrections vs HOLD V4/V5.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { isCriticalPriority, parseSupportTimelinePage } from "./ticket-view";

const v4Path =
  "docs/platform/sql-candidates/platform_support_live_e2e_closure_v4_core_fix.sql";
const v5Path =
  "docs/platform/sql-candidates/platform_support_core_sql_correction_v5.sql";
const v5HoldPath =
  "docs/platform/sql-candidates/platform_support_core_sql_correction_v5.HOLD.sql";
const v6Path =
  "docs/platform/sql-candidates/platform_support_core_security_final_closure_v6.sql";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

const v4 = readFileSync(v4Path, "utf8");
const v5 = readFileSync(v5Path, "utf8");
const v5Hold = readFileSync(v5HoldPath, "utf8");
const v6 = readFileSync(v6Path, "utf8");

assert.equal(
  sha(v4),
  "7d0804d4f81580c9c5a145bd17cb1ca3d284ad74da91cbbaae6167138742e6ad",
);
assert.equal(
  sha(v5),
  "b620ffc271dd2c644ee851834e327bfb97e59b925e2581c2184c5c05dc9cff4c",
);
assert.equal(sha(v5), sha(v5Hold), "V5 HOLD copy must match immutable V5 bytes");
assert.equal(
  sha(v6),
  "7eb2c2097a764000b987517891744868f8fe8768ea113cd818b58cc5f14a900b",
);

// P0: no authenticated EXECUTE on internal helpers
assert.doesNotMatch(v6, /grant execute on function public\._psv5_[^\n]+ to authenticated/i);
assert.match(
  v6,
  /revoke all on function public\._psv5_require_active_platform_admin\(uuid\) from public, anon, authenticated/,
);
assert.match(
  v6,
  /revoke all on function public\._psv5_support_timeline_page\(uuid, timestamptz, text, integer\) from public, anon, authenticated/,
);

// P0: NULL status denies (no coalesce-to-active)
assert.doesNotMatch(v6, /coalesce\(pa\.status,\s*'active'\)\s*=\s*'active'/);
assert.match(v6, /pa\.status = 'active'/);
assert.match(v6, /_ppsf258_require_platform_access/);

// Timeline: ticket id (not composite caller row) + has_more / next_cursor
assert.match(v6, /_psv5_support_timeline_page\(\s*p_ticket_id uuid/);
assert.match(v6, /'has_more'/);
assert.match(v6, /'next_cursor'/);
assert.match(v6, /v_fetch := v_limit \+ 1/);

// SHA-256 idempotency (not md5)
assert.doesNotMatch(v6, /md5\(/);
assert.match(v6, /extensions\.digest\([\s\S]*?'sha256'/);
assert.match(v6, /idempotency_payload_conflict/);
assert.match(v6, /invalid_idempotency_key/);

// Notify: message↔ticket validation + event_key + diagnostics + mark-read
assert.match(v6, /notify_message_ticket_mismatch/);
assert.match(v6, /'event_key', 'support_customer_reply'/);
assert.match(v6, /platform_support_notify_delivery_diagnostics/);
assert.match(v6, /mark_platform_support_operator_notification_read/);

// Critical policy retained
assert.match(v6, /in \('critical', 'urgent'\)/);
assert.equal(isCriticalPriority("high"), false);
assert.equal(isCriticalPriority("urgent"), true);

const page = parseSupportTimelinePage({
  has_more: true,
  limit: 100,
  next_cursor: { before: "2026-01-01T00:00:00Z", before_id: "1-msg:abc" },
});
assert.equal(page.hasMore, true);
assert.equal(page.nextBeforeId, "1-msg:abc");

assert.match(v6, /Staging auedugihkduoaikfusqe/);
assert.match(v6, /PREPARED ONLY/);
assert.match(v6, /PREPARED_ONLY_platform_support_core_security_final_closure_v6/);

console.log("core-sql-security-final-closure-v6.contract.test.ts: ok");
console.log("v6_sha256=", sha(v6));
