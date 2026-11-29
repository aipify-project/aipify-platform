import assert from "node:assert/strict";
import {
  APPROVED_BILLING_COMMUNICATION_STANDARD,
  PRODUCT_COMMUNICATION_GLOBAL_TEMPLATES,
  PRODUCT_COMMUNICATION_TRANSPORT_ALLOWED,
  assertNoPersonOrTenantInProductOfAipifyHref,
  buildProductOfAipifyHref,
  isLegacyForbiddenGraceTemplate,
  resolveTemplateForProduct,
} from "./agnostic-template-model";

assert.equal(PRODUCT_COMMUNICATION_TRANSPORT_ALLOWED, false);
assert.equal(APPROVED_BILLING_COMMUNICATION_STANDARD.forbiddenLegacyGraceDays, 3);
assert.equal(APPROVED_BILLING_COMMUNICATION_STANDARD.stripeSmartRetriesMax, 8);
assert.equal(APPROVED_BILLING_COMMUNICATION_STANDARD.failedRenewalExtraAccessDays, 5);
assert.ok(PRODUCT_COMMUNICATION_GLOBAL_TEMPLATES.length >= 20);
assert.equal(isLegacyForbiddenGraceTemplate("payment_grace_3_days"), true);
assert.equal(isLegacyForbiddenGraceTemplate("renewal_reminder"), false);

const href = buildProductOfAipifyHref("commission_paid");
assert.match(href, /^https:\/\/aipify\.ai\//);
assert.match(href, /utm_campaign=product_of_aipify/);
assert.match(href, /utm_content=commission_paid/);
assertNoPersonOrTenantInProductOfAipifyHref(href);
assert.throws(() =>
  assertNoPersonOrTenantInProductOfAipifyHref("https://aipify.ai/?utm_source=x&tenant_id=abc"),
);

const globalTpl = resolveTemplateForProduct({
  eventKey: "product_activated",
  productKey: "sales_partner",
});
assert.ok(globalTpl);
assert.equal(globalTpl?.plane, "global_standard");
assert.equal(globalTpl?.transportAllowed, false);

console.log("product-communication/agnostic-template-model.test.ts: ok");
