import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  COMMERCE_BRAND_ASSET_GAP,
  COMMERCE_INTEGRATION_BRAND_SRC,
  listStoreTrackingCards,
} from "./commerce-brand-assets";

const root = process.cwd();

assert.equal(listStoreTrackingCards().length, 4);

for (const [id, src] of Object.entries(COMMERCE_INTEGRATION_BRAND_SRC)) {
  assert.ok(src.startsWith("/branding/commerce-integrations/"), id);
  const rel = src.replace(/^\//, "");
  assert.ok(existsSync(join(root, "public", rel)), `missing asset file for ${id}: ${rel}`);
}

assert.equal(COMMERCE_BRAND_ASSET_GAP.wordpress.status, "OFFICIAL_INSTALLED");
assert.match(COMMERCE_INTEGRATION_BRAND_SRC.wordpress, /\.png$/);
assert.equal(COMMERCE_BRAND_ASSET_GAP.shopify.status, "TEMPORARY_FALLBACK");
assert.equal(COMMERCE_BRAND_ASSET_GAP.woocommerce.status, "TEMPORARY_FALLBACK");
assert.match(COMMERCE_BRAND_ASSET_GAP.shopify.blocker, /written authorization/i);
assert.match(COMMERCE_BRAND_ASSET_GAP.woocommerce.blocker, /trademark license/i);

console.log("commerce-brand-assets ASSET_GAP: ok");
