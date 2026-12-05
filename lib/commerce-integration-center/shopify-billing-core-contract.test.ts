import assert from "node:assert/strict";
import {
  assertCapacityMatchesCoreRequirements,
  listShopifySalesPartnerCapacityPackages,
  mayUseShopifyBillingApi,
  SHOPIFY_APP_STORE_BILLING_STRATEGY,
  shopifyInstallEntitlementAuthority,
} from "./shopify-billing-core-contract";

assert.equal(SHOPIFY_APP_STORE_BILLING_STRATEGY.shopifyBillingApi, false);
assert.equal(SHOPIFY_APP_STORE_BILLING_STRATEGY.economicActivation, false);
assert.equal(SHOPIFY_APP_STORE_BILLING_STRATEGY.hardcodedPricesForbidden, true);
assert.equal(SHOPIFY_APP_STORE_BILLING_STRATEGY.duplicateSubscriptionsForbidden, true);

const packages = listShopifySalesPartnerCapacityPackages();
assert.deepEqual(
  packages.map((p) => p.maxActiveSellers),
  [10, 50, 100, 250],
);

const capacity = assertCapacityMatchesCoreRequirements();
assert.equal(capacity.ok, true);

assert.equal(mayUseShopifyBillingApi(), false);

const authority = shopifyInstallEntitlementAuthority();
assert.equal(authority.shopifyBillingApi, false);
assert.equal(
  authority.licenseSnapshotRpc,
  "get_sales_partner_program_license_snapshot",
);

console.log("shopify-billing-core-contract.test.ts: ok");
