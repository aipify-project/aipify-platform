import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

const routes = [
  "app/api/aipify/partner-success-engine/partners/route.ts",
  "app/api/aipify/partner-success-engine/export/route.ts",
  "app/api/aipify/partner-success-engine/engagements/route.ts",
];

for (const rel of routes) {
  const source = read(rel);
  assert.doesNotMatch(source, /error:\s*error\.message/);
  assert.doesNotMatch(source, /Failed to /);
  assert.doesNotMatch(source, /Unauthorized/);
}

assert.match(read(routes[0]), /partner_save_failed/);
assert.match(read(routes[0]), /partner_status_update_failed/);
assert.match(read(routes[1]), /partner_export_failed/);
assert.match(read(routes[2]), /partner_engagement_failed/);

const panel = read("components/app/partner-success-engine/PartnerSuccessEngineDashboardPanel.tsx");
assert.doesNotMatch(panel, /body\.error/);
assert.match(panel, /labels\.createFailed/);
assert.match(panel, /labels\.exportFailed/);

console.log("sanitised-partner-success-errors.contract.test.ts: ok");
