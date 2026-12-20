import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildMerchantTrackingHref,
  validateMerchantSalesLinkDraft,
} from "./merchant-sales-links";
import {
  SELLER_APPLICATION_WRITES_ACTIVATED,
  SELLER_SEAT_ACTIVATION_ACTIVATED,
} from "./seller-membership-list";
import { MERCHANT_SALES_LINK_WRITES_ACTIVATED } from "./merchant-sales-links";
import { RECRUITMENT_LANDING_WRITES_ACTIVATED } from "./recruitment-landing";
import { MERCHANT_CONVERSION_INGEST_ACTIVATED } from "./merchant-conversion";
import { PRODUCTION_LOCAL_FIXTURE_CREDIT_ALLOWED } from "./conversion-contract-v27";
import { MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED } from "./commission-rules";
import { PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED } from "./product-commission-register";
import { PUBLIC_RECRUITMENT_APPLY_ACTIVATED } from "./public-recruitment-core";
import { exampleCommissionMajor, validateMerchantCommissionRuleDraft } from "./commission-rules";

assert.equal(SELLER_SEAT_ACTIVATION_ACTIVATED, false);
assert.equal(SELLER_APPLICATION_WRITES_ACTIVATED, false);
assert.equal(MERCHANT_SALES_LINK_WRITES_ACTIVATED, false);
assert.equal(RECRUITMENT_LANDING_WRITES_ACTIVATED, false);
assert.equal(PUBLIC_RECRUITMENT_APPLY_ACTIVATED, false);
assert.equal(MERCHANT_CONVERSION_INGEST_ACTIVATED, false);
assert.equal(PRODUCTION_LOCAL_FIXTURE_CREDIT_ALLOWED, false);
assert.equal(MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED, false);
assert.equal(PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED, false);

const linkOk = validateMerchantSalesLinkDraft({
  label: "Homepage",
  destinationUrl: "https://shop.example",
  destinationPath: "/products/abc",
});
assert.equal(linkOk.ok, true);
if (linkOk.ok) {
  const href = buildMerchantTrackingHref({
    ...linkOk.value,
    token: "tok_test",
  });
  assert.match(href, /^https:\/\/shop\.example\//);
  assert.match(href, /aipify_sp=tok_test/);
  assert.doesNotMatch(href, /aipify\.ai\/pricing/);
}

const badLink = validateMerchantSalesLinkDraft({
  label: "X",
  destinationUrl: "http://insecure.example",
  destinationPath: "",
});
assert.equal(badLink.ok, false);

const fixed = validateMerchantCommissionRuleDraft({
  mode: "fixed",
  fixedAmountMajor: 25,
  currency: "eur",
  exampleOrderNetMajor: 200,
});
assert.equal(fixed.ok, true);
if (fixed.ok) assert.equal(exampleCommissionMajor(fixed.value), 25);

const pct = validateMerchantCommissionRuleDraft({
  mode: "percent",
  percentOfEligible: 12.5,
  exampleOrderNetMajor: 80,
});
assert.equal(pct.ok, true);
if (pct.ok) assert.equal(exampleCommissionMajor(pct.value), 10);

// Growth Partners CSP materials must not leak into tenant commercial materials route.
const materialsRoute = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/materials/route.ts"),
  "utf8",
);
assert.match(materialsRoute, /tenant_commercial/);
assert.match(materialsRoute, /list_sales_partner_merchant_materials/);
assert.match(materialsRoute, /tenant_seller_published_materials/);
assert.match(materialsRoute, /access\.source === "tenant_commercial"/);

const salesLinksRoute = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/sales-links/route.ts"),
  "utf8",
);
assert.doesNotMatch(salesLinksRoute, /csp_list_sales_materials/);
assert.doesNotMatch(salesLinksRoute, /csp_create_attribution_link/);
assert.match(salesLinksRoute, /list_sales_partner_merchant_sales_links/);
assert.doesNotMatch(salesLinksRoute, /sales_links_core_pending/);
assert.match(salesLinksRoute, /if \(!MERCHANT_SALES_LINK_WRITES_ACTIVATED\)/);

console.log("operational-isolation.contract.test.ts: ok");
