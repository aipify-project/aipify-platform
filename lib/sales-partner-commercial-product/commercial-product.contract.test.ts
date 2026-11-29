import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  assertMissingPriceIsNotZero,
  buildSalesPartnerSalesPageModel,
  presentSalesPartnerCatalogLevels,
  renderSalesPartnerSystemEmail,
  SALES_PARTNER_EMAIL_TEMPLATES,
  SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED,
  defaultSalesPartnerWhiteLabel,
  validateSalesPartnerWhiteLabel,
} from "./index";

const root = process.cwd();

assert.equal(SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED, false);

const empty = presentSalesPartnerCatalogLevels(null);
assert.ok(empty.length >= 5);
for (const row of empty) {
  assert.equal(row.priceAvailable, false);
  assert.equal(row.checkoutAllowed, false);
  assert.ok(assertMissingPriceIsNotZero(row));
}

const published = presentSalesPartnerCatalogLevels([
  {
    licenseLevelKey: "starter",
    label: "Starter",
    maxActiveSellers: 10,
    currency: "NOK",
    priceAmountMajor: 499,
    interval: "month",
    checkoutReady: true,
  },
]);
assert.equal(published[0]?.priceAvailable, true);
assert.equal(published[0]?.checkoutAllowed, true);

const model = buildSalesPartnerSalesPageModel({
  env: { VERCEL_ENV: "production" },
});
assert.equal(model.purchaseUiAllowed, false);
assert.equal(model.checkout.enabled, false);
assert.equal(model.freeCspSeparate, true);
assert.ok(model.checkout.reasons.includes("production_checkout_closed"));

const bad = validateSalesPartnerWhiteLabel({
  companyName: "",
  programName: "x",
  primaryColor: "red",
  secondaryColor: "#6366F1",
  allowRemoveVendorAttribution: true,
});
assert.equal(bad.ok, false);

const good = validateSalesPartnerWhiteLabel({
  ...defaultSalesPartnerWhiteLabel("Acme", "Acme Partners"),
  domainVerified: false,
});
assert.equal(good.ok, true);
if (good.ok) assert.equal(good.value.allowRemoveVendorAttribution, false);

assert.ok(SALES_PARTNER_EMAIL_TEMPLATES.length >= 20);
const rendered = renderSalesPartnerSystemEmail({
  templateKey: "partner_welcome",
  locale: "en",
  branding: defaultSalesPartnerWhiteLabel(),
  ctaHref: "/app/sales-partner",
});
assert.equal(rendered.ok, true);
if (rendered.ok) {
  assert.equal(rendered.sendActivated, false);
  assert.match(rendered.html, /Product of Aipify/);
  assert.match(rendered.plainText, /Product of Aipify/);
  assert.doesNotMatch(rendered.html, /<script/i);
}

const clickRoute = readFileSync(
  join(root, "app/api/aipify/product-attribution/click/route.ts"),
  "utf8",
);
assert.match(clickRoute, /aipify\.ai/);
assert.doesNotMatch(clickRoute, /searchParams\.get\(["']redirect/);

const salesPage = readFileSync(
  join(root, "components/app/sales-partner-commercial/SalesPartnerCommercialSalesPage.tsx"),
  "utf8",
);
assert.match(salesPage, /buildSalesPartnerSalesPageModel/);
assert.doesNotMatch(salesPage, /499 NOK/);

console.log("sales-partner-commercial-product/commercial-product.contract.test.ts: ok");
