import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

const routes = [
  "app/api/app/sales-partner/recruitment/route.ts",
  "app/api/app/sales-partner/recruitment/publish/route.ts",
  "app/api/app/sales-partner/products/route.ts",
  "app/api/app/sales-partner/conversions/ingest/route.ts",
  "app/api/public/sales-partner/recruitment/apply/route.ts",
];

for (const rel of routes) {
  const source = read(rel);
  assert.doesNotMatch(source, /error:\s*error\.message/);
  assert.doesNotMatch(source, /error:\s*message/);
  assert.doesNotMatch(source, /Unauthorized/);
}

const recruitment = read("app/api/app/sales-partner/recruitment/route.ts");
assert.match(recruitment, /recruitment_failed/);
assert.match(recruitment, /recruitment_save_failed/);

const publish = read("app/api/app/sales-partner/recruitment/publish/route.ts");
assert.match(publish, /recruitment_publish_failed/);

const products = read("app/api/app/sales-partner/products/route.ts");
assert.match(products, /products_failed/);
assert.match(products, /product_update_failed/);
assert.match(products, /product_create_failed/);

const ingest = read("app/api/app/sales-partner/conversions/ingest/route.ts");
assert.match(ingest, /conversion_ingest_failed/);

const apply = read("app/api/public/sales-partner/recruitment/apply/route.ts");
assert.match(apply, /recruitment_apply_failed/);

console.log("sanitised-recruitment-product-errors.contract.test.ts: ok");
