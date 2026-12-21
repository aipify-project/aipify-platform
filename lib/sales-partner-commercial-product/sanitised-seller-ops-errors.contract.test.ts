import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

const routes = [
  "app/api/app/sales-partner/sellers/applications/decide/route.ts",
  "app/api/app/sales-partner/sellers/applications/[id]/route.ts",
  "app/api/app/sales-partner/sellers/route.ts",
  "app/api/app/sales-partner/sellers/invite/route.ts",
  "app/api/app/sales-partner/sellers/invite/accept/route.ts",
  "app/api/app/sales-partner/sellers/activate/route.ts",
  "app/api/app/sales-partner/branding/route.ts",
  "app/api/app/sales-partner/branding/logo/route.ts",
  "app/api/app/sales-partner/capacity/route.ts",
  "app/api/app/sales-partner/activity/route.ts",
  "app/api/app/sales-partner/email/preview/route.ts",
  "app/api/app/sales-partner/email/staging-send/route.ts",
  "app/api/app/sales-partner/materials/route.ts",
  "app/api/app/sales-partner/materials/storage/route.ts",
  "app/api/app/sales-partner/commerce-integrations/import/route.ts",
];

for (const rel of routes) {
  const source = read(rel);
  assert.doesNotMatch(source, /error:\s*error\.message/);
  assert.doesNotMatch(source, /error:\s*message/);
  assert.doesNotMatch(source, /detail:\s*error\.message/);
  assert.doesNotMatch(source, /reason:\s*upsert\.error\.message/);
}

assert.match(read("app/api/app/sales-partner/sellers/applications/decide/route.ts"), /seller_application_decide_failed/);
assert.match(read("app/api/app/sales-partner/branding/route.ts"), /branding_failed/);
assert.match(read("app/api/app/sales-partner/branding/route.ts"), /branding_save_failed/);
assert.match(read("app/api/app/sales-partner/materials/route.ts"), /materials_write_failed/);
assert.match(read("app/api/app/sales-partner/commerce-integrations/import/route.ts"), /commerce_import_failed/);

console.log("sanitised-seller-ops-errors.contract.test.ts: ok");
