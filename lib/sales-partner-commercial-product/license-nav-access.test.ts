import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(
  join(process.cwd(), "lib/sales-partner-commercial-product/license-nav-access.ts"),
  "utf8",
);

assert.match(src, /tenant_commercial/);
assert.match(src, /mayOperateProgram/);
assert.doesNotMatch(src, /source: "module"/);
assert.doesNotMatch(src, /is_tenant_module_enabled/);
assert.match(src, /Module flag alone must NEVER grant access/);
