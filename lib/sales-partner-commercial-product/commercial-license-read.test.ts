import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(
  join(process.cwd(), "lib/sales-partner-commercial-product/commercial-license-read.ts"),
  "utf8",
);

assert.match(src, /createServiceRoleClient/);
assert.match(src, /readSalesPartnerLicenseSnapshots/);
assert.match(src, /tenant_commercial/);
assert.match(src, /mayOperateProgram/);
assert.match(src, /Fail-closed/);
assert.doesNotMatch(src, /is_tenant_module_enabled/);
assert.doesNotMatch(src, /userHasCspPartnerAccess/);

console.log("commercial-license-read.test.ts: ok");
