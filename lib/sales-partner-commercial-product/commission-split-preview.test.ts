import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { computeCommissionSplitPreview } from "./commission-split-preview";
import { listStoreTrackingCards } from "./commerce-brand-assets";

const fixed = computeCommissionSplitPreview({
  orderNetMajor: 1000,
  mode: "fixed",
  fixedAmountMajor: 200,
  percentOfEligible: null,
});
assert.equal(fixed.ok, true);
if (fixed.ok) {
  assert.equal(fixed.sellerMajor, 200);
  assert.equal(fixed.companyMajor, 800);
  assert.equal(fixed.sellerPercent, 20);
  assert.equal(fixed.companyPercent, 80);
}

const pct = computeCommissionSplitPreview({
  orderNetMajor: 1000,
  mode: "percent",
  fixedAmountMajor: null,
  percentOfEligible: 20,
});
assert.equal(pct.ok, true);
if (pct.ok) {
  assert.equal(pct.sellerMajor, 200);
  assert.equal(pct.companyMajor, 800);
}

const product = computeCommissionSplitPreview({
  orderNetMajor: 5000,
  mode: "fixed",
  fixedAmountMajor: 2000,
  percentOfEligible: null,
});
assert.equal(product.ok, true);
if (product.ok) {
  assert.equal(product.sellerMajor, 2000);
  assert.equal(product.companyMajor, 3000);
  assert.equal(product.sellerPercent, 40);
  assert.equal(product.companyPercent, 60);
}

assert.equal(
  computeCommissionSplitPreview({
    orderNetMajor: 100,
    mode: "fixed",
    fixedAmountMajor: 200,
    percentOfEligible: null,
  }).ok,
  false,
);
assert.equal(
  computeCommissionSplitPreview({
    orderNetMajor: 1000,
    mode: "percent",
    fixedAmountMajor: null,
    percentOfEligible: 120,
  }).ok,
  false,
);

const cards = listStoreTrackingCards();
assert.equal(cards.length, 4);
assert.deepEqual(
  cards.map((c) => c.id),
  ["shopify", "woocommerce", "wordpress", "other_store"],
);
assert.equal(cards.every((c) => c.operational === false), true);

const rulesPanel = readFileSync(
  join(process.cwd(), "components/app/sales-partner-commercial/SalesPartnerCommissionRulesPanel.tsx"),
  "utf8",
);
assert.match(rulesPanel, /lg:grid-cols-2/);
assert.match(rulesPanel, /CommissionSplitPreview/);

const tracking = readFileSync(
  join(process.cwd(), "components/app/sales-partner-commercial/SalesPartnerSettingsHubPanel.tsx"),
  "utf8",
);
assert.match(tracking, /CommerceIntegrationCenterPanel/);

const cicPanel = readFileSync(
  join(
    process.cwd(),
    "components/app/sales-partner-commercial/CommerceIntegrationCenterPanel.tsx",
  ),
  "utf8",
);
assert.match(cicPanel, /MerchantIntegrationCard/);
assert.match(cicPanel, /filterCicProviders/);
assert.match(cicPanel, /2xl:grid-cols-4/);

for (const file of [
  "shopify-mark.svg",
  "woocommerce-mark.svg",
  "other-store-mark.svg",
]) {
  assert.ok(
    readFileSync(join(process.cwd(), "public/branding/commerce-integrations", file), "utf8")
      .length > 40,
  );
}
assert.ok(
  readFileSync(
    join(process.cwd(), "public/branding/commerce-integrations/wordpress-mark.png"),
  ).byteLength > 1000,
  "official WordPress logotype PNG required",
);

console.log("commission-split-preview.test.ts: ok");
