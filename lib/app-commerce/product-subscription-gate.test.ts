import assert from "node:assert/strict";
import {
  collectActiveBillableProductKeys,
  evaluateProductSubscriptionCheckoutGate,
  isBillableCommerceSubscription,
} from "./product-subscription-gate";

assert.equal(
  isBillableCommerceSubscription({
    status: "active",
    provider: "aipify_internal_non_billable",
    price_amount: 0,
  }),
  false,
  "internal non-billable must not count as billable",
);

assert.equal(
  isBillableCommerceSubscription({
    status: "active",
    provider: "stripe",
    price_amount: 49900,
    product_package_key: "sales_partner_commercial",
  }),
  true,
);

assert.deepEqual(
  collectActiveBillableProductKeys([
    {
      status: "active",
      provider: "aipify_internal_non_billable",
      product_package_key: "enterprise",
    },
    {
      status: "active",
      provider: "stripe",
      product_package_key: "website_kompis",
    },
    {
      status: "canceled",
      provider: "stripe",
      product_package_key: "kompis_bedrift",
    },
  ]),
  ["website_kompis"],
);

const cross = evaluateProductSubscriptionCheckoutGate({
  productKey: "website_kompis",
  hasActiveCommercialSalesPartnerLicense: true,
  activeBillableProductKeys: ["sales_partner_commercial"],
});
assert.equal(cross.ok, true, "different product must remain purchasable");

const same = evaluateProductSubscriptionCheckoutGate({
  productKey: "website_kompis",
  activeBillableProductKeys: ["website_kompis"],
});
assert.equal(same.ok, false);
if (!same.ok) assert.equal(same.error, "active_subscription_exists");

const spDup = evaluateProductSubscriptionCheckoutGate({
  productKey: "sales_partner_commercial",
  hasActiveCommercialSalesPartnerLicense: true,
  activeBillableProductKeys: [],
});
assert.equal(spDup.ok, false);
if (!spDup.ok) assert.equal(spDup.error, "active_commercial_license_exists");

const freeToPaid = evaluateProductSubscriptionCheckoutGate({
  productKey: "sales_partner_commercial",
  hasActiveCommercialSalesPartnerLicense: false,
  activeBillableProductKeys: [],
});
assert.equal(freeToPaid.ok, true, "free/internal must not block paid SP purchase");

console.log("product-subscription-gate.test.ts: PASS");
