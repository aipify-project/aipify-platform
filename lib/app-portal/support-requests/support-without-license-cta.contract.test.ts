import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { classifySupportRpcError } from "./error-codes";

const root = process.cwd();
const center = readFileSync(
  join(root, "components/app/app-portal/SupportRequestsCenterPanel.tsx"),
  "utf8",
);
const detail = readFileSync(
  join(root, "components/app/app-portal/SupportRequestDetailPanel.tsx"),
  "utf8",
);
const intake = readFileSync(join(root, "app/api/support-intake/web/route.ts"), "utf8");

assert.equal(classifySupportRpcError("Active subscription required"), "permission_denied");
assert.doesNotMatch(center, /\/app\/license/);
assert.doesNotMatch(detail, /\/app\/license/);
assert.doesNotMatch(center, /subscription_required/);
assert.doesNotMatch(detail, /subscription_required/);
assert.match(intake, /unsupported_locale/);
assert.match(intake, /matchCustomerActiveLocale/);
assert.match(intake, /getLocale/);
assert.doesNotMatch(intake, /requestedLocale\.trim\(\)\.slice\(0, 16\)/);
console.log("support without license CTA contract pass");
