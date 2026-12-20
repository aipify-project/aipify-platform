import assert from "node:assert/strict";
import {
  productFilterMatches,
  uniqueProductFilterKeys,
} from "./customer-product-filter";

assert.equal(productFilterMatches("all", ["kompis_web"]), true);
assert.equal(productFilterMatches("sales_partner_commercial", ["sales_partner"]), true);
assert.equal(productFilterMatches("kompis_web", ["website_kompis"]), true);
assert.equal(productFilterMatches("kompis_bedrift", ["website_kompis"]), false);
assert.deepEqual(uniqueProductFilterKeys(["Sales_Partner", "sales_partner", null]), [
  "sales_partner",
]);

console.log("customer-product-filter.test.ts: ok");
