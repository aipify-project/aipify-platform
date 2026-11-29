import assert from "node:assert/strict";
import {
  filterCustomerIntegrationsCatalogProviders,
  isHiddenFromCustomerIntegrationsCatalog,
} from "./customer-catalog-visibility";

assert.equal(isHiddenFromCustomerIntegrationsCatalog("stripe"), true);
assert.equal(isHiddenFromCustomerIntegrationsCatalog("canva"), true);
assert.equal(isHiddenFromCustomerIntegrationsCatalog("shopify"), false);
assert.equal(isHiddenFromCustomerIntegrationsCatalog("wordpress"), false);
assert.equal(isHiddenFromCustomerIntegrationsCatalog("microsoft365"), false);

const filtered = filterCustomerIntegrationsCatalogProviders([
  { provider_key: "shopify" },
  { provider_key: "stripe" },
  { provider_key: "canva" },
  { provider_key: "wordpress" },
]);
assert.deepEqual(
  filtered.map((p) => p.provider_key),
  ["shopify", "wordpress"],
);

console.log("customer-catalog-visibility: ok");
