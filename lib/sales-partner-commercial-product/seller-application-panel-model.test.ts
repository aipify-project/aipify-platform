import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(
  join(process.cwd(), "lib/sales-partner-commercial-product/seller-application-panel-model.ts"),
  "utf8",
);

assert.match(src, /status === "certification_required"/);
assert.match(src, /return "pending"/);
assert.match(src, /Public signup stores certification_required before Platform approval/);
assert.match(src, /!\["approved", "active", "certified"\]\.includes\(status\)/);
assert.match(src, /salesBackground: profile.salesBackground/);
assert.match(src, /gender: profile.gender/);

console.log("seller-application-panel-model.test.ts: ok");
