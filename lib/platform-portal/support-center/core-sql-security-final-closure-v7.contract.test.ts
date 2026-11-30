/**
 * Local contract checks for V7 support Core security continuation candidate.
 * Does not apply SQL. V6 HOLD bytes must remain unchanged.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { isCriticalPriority } from "./ticket-view";
import { listMerchantProgramEmailTemplates } from "@/lib/sales-partner-commercial-product/email-templates";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

const v6Path =
  "docs/platform/sql-candidates/platform_support_core_security_final_closure_v6.sql";
const v6HoldPath =
  "docs/platform/sql-candidates/platform_support_core_security_final_closure_v6.HOLD.sql";
const v7Path =
  "docs/platform/sql-candidates/platform_support_core_security_final_closure_v7.sql";

const v6 = readFileSync(v6Path, "utf8");
const v6Hold = readFileSync(v6HoldPath, "utf8");
const v7 = readFileSync(v7Path, "utf8");

assert.equal(
  sha(v6),
  "7eb2c2097a764000b987517891744868f8fe8768ea113cd818b58cc5f14a900b",
);
assert.equal(sha(v6), sha(v6Hold), "V6 HOLD must match immutable V6");
assert.equal(
  sha(v7),
  "3317f80d2dc05777d4b037e503c500147ed1f5fc687ec2fecc4f571bed46aea0",
);

assert.doesNotMatch(v7, /grant execute on function public\._psv5_[^\n]+ to authenticated/i);
assert.doesNotMatch(v7, /coalesce\(pa\.status,\s*'active'\)/);
assert.match(v7, /archive_platform_support_operator_notification/);
assert.match(v7, /_psv5_notify_platform_operators_new_ticket/);
assert.match(v7, /reconcile_platform_support_notify_diagnostics/);
assert.match(v7, /create_app_portal_support_request/);
assert.match(v7, /'event_key', 'support_new_ticket'/);
assert.match(v7, /PREPARED_ONLY_platform_support_core_security_final_closure_v7/);
assert.equal(isCriticalPriority("high"), false);

const merchant = listMerchantProgramEmailTemplates();
assert.ok(merchant.every((t) => t.status !== "unsupported_without_academy_contract"));
assert.ok(!merchant.some((t) => t.key === "academy_completed"));

console.log("core-sql-security-final-closure-v7.contract.test.ts: ok");
console.log("v7_sha256=", sha(v7));
