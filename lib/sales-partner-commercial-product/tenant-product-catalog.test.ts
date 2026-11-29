import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(
  join(process.cwd(), "lib/sales-partner-commercial-product/tenant-product-catalog.ts"),
  "utf8",
);
assert.match(src, /isAipifyCommercialSubscriptionProductKey/);
assert.match(src, /AIPIFY_COMMERCIAL_PRODUCT_KEYS/);
assert.match(src, /empty_unconfigured/);
assert.match(src, /Never falls back to App Commerce/);
assert.match(src, /sales_partner_starter/);

const route = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/products/route.ts"),
  "utf8",
);
assert.match(route, /loadTenantCommercialProductCatalog/);
assert.doesNotMatch(route, /loadAppCommerceCatalog/);

console.log("tenant-product-catalog V24: ok");
