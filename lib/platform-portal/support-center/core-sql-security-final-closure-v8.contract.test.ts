/**
 * Local contract checks for V8 Staging readiness candidate.
 * Does not apply SQL. V7 HOLD bytes must remain unchanged.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { isCriticalPriority } from "./ticket-view";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

const v7Path =
  "docs/platform/sql-candidates/platform_support_core_security_final_closure_v7.sql";
const v7HoldPath =
  "docs/platform/sql-candidates/platform_support_core_security_final_closure_v7.HOLD.sql";
const v8Path =
  "docs/platform/sql-candidates/platform_support_core_security_final_closure_v8.sql";

const v7 = readFileSync(v7Path, "utf8");
const v7Hold = readFileSync(v7HoldPath, "utf8");
const v8 = readFileSync(v8Path, "utf8");

assert.equal(
  sha(v7),
  "3317f80d2dc05777d4b037e503c500147ed1f5fc687ec2fecc4f571bed46aea0",
);
assert.equal(sha(v7), sha(v7Hold), "V7 HOLD must match immutable V7");
assert.equal(
  sha(v8),
  "31d047d2be25c66ca3b3b4916a96b8b0149684c59cde75b40e64e2e72f0fcb50",
);

assert.match(v8, /trg_psv8_notify_new_support_ticket/);
assert.match(v8, /_psv8_trg_notify_new_support_ticket/);
assert.match(v8, /operator_notify_deferred_to_trigger/);
assert.match(v8, /archive_platform_support_operator_notification/);
assert.match(v8, /reconcile_platform_support_notify_diagnostics/);
assert.doesNotMatch(v8, /grant execute on function public\._psv[58]_[^\n]+ to authenticated/i);
assert.doesNotMatch(v8, /coalesce\(pa\.status,\s*'active'\)/);
assert.match(v8, /PREPARED_ONLY_platform_support_core_security_final_closure_v8/);
assert.equal(isCriticalPriority("high"), false);

const api = readFileSync(
  "app/api/platform-portal/support-operator-notifications/route.ts",
  "utf8",
);
assert.match(api, /reconcile_platform_support_notify_diagnostics/);
assert.match(api, /action === "reconcile"/);

console.log("core-sql-security-final-closure-v8.contract.test.ts: ok");
console.log("v8_sha256=", sha(v8));
