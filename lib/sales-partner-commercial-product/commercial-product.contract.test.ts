import assert from "node:assert/strict";
import {
  SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED,
  SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED,
  SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED,
  SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS,
  SALES_PARTNER_COMMERCIAL_SALES_ROUTE,
  SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
  SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE,
  assertMissingPriceIsNotZero,
  buildSalesPartnerSalesPageModel,
  presentSalesPartnerCatalogLevels,
  SALES_PARTNER_EMAIL_TEMPLATES,
  renderSalesPartnerSystemEmail,
  defaultSalesPartnerWhiteLabel,
  validateSalesPartnerWhiteLabel,
  salesPartnerEmailSendGates,
} from "./index";
import { resolveSellerInviteGreeting } from "./email-i18n";
import { SALES_PARTNER_COMMERCIAL_LICENSE_FOUNDATION } from "@/lib/sales-partner-commercial-license";

assert.equal(SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED, false);
assert.equal(SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED, false);
assert.equal(SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED, false);
assert.equal(salesPartnerEmailSendGates().productionSend, false);
assert.equal(salesPartnerEmailSendGates().stagingSend, false);
assert.equal(
  SALES_PARTNER_COMMERCIAL_LICENSE_FOUNDATION.purchaseUi.mayClaimPurchasableBeforePaymentIntegration,
  false,
);
assert.equal(SALES_PARTNER_COMMERCIAL_SALES_ROUTE, "/app/store/sales-partner");
assert.equal(
  SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE,
  "/app/sales-partner/settings?tab=recruitment",
);
assert.equal(
  SALES_PARTNER_COMMERCIAL_EMAIL_TEMPLATES_ROUTE,
  "/app/sales-partner/settings?tab=communication",
);
assert.equal(SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS.starter.maxActiveSellers, 10);
assert.equal(SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS.starter.priceAmountMajorNokExVat, 499);

const empty = presentSalesPartnerCatalogLevels(null);
assert.ok(empty.length >= 5);
assert.ok(empty.every((row) => row.priceAvailable === false));
assert.ok(empty.every((row) => assertMissingPriceIsNotZero(row)));

const model = buildSalesPartnerSalesPageModel();
assert.equal(model.purchaseUiAllowed, false);
assert.equal(model.checkout.productionClosed, true);
assert.equal(model.checkout.enabled, false);
assert.equal(model.freeCspSeparate, true);

assert.ok(SALES_PARTNER_EMAIL_TEMPLATES.length >= 25);
assert.ok(SALES_PARTNER_EMAIL_TEMPLATES.some((t) => t.key === "invoice_receipt"));
assert.ok(SALES_PARTNER_EMAIL_TEMPLATES.some((t) => t.key === "payment_recovery"));
const branding = defaultSalesPartnerWhiteLabel("Example Co", "Partners");
assert.equal(branding.allowRemoveVendorAttribution, false);
const invalid = validateSalesPartnerWhiteLabel({
  ...branding,
  allowRemoveVendorAttribution: false,
  primaryColor: "not-a-color",
});
assert.equal(invalid.ok, false);

const rendered = renderSalesPartnerSystemEmail({
  templateKey: "partner_welcome",
  locale: "en",
  branding,
  variables: { seller_name: "Alex" },
  ctaHref: "/app/sales-partner",
});
assert.equal(rendered.ok, true);
if (rendered.ok) {
  assert.match(rendered.html, /Product of Aipify/);
  assert.match(rendered.plainText, /Product of Aipify/);
  assert.doesNotMatch(rendered.html, /<script/i);
}

const missingLocale = renderSalesPartnerSystemEmail({
  templateKey: "partner_welcome",
  locale: "de",
  branding,
  variables: { seller_name: "Alex" },
  ctaHref: "/app/sales-partner",
});
assert.equal(missingLocale.ok, false);
if (!missingLocale.ok) assert.equal(missingLocale.reason, "missing_locale_copy");

assert.equal(resolveSellerInviteGreeting("no", "Alex"), "Hei Alex,");
assert.equal(resolveSellerInviteGreeting("de", "Alex"), null);

const inviteNo = renderSalesPartnerSystemEmail({
  templateKey: "partner_invited",
  locale: "no",
  branding,
  variables: { company: "Example Co" },
  ctaHref: "/app/sales-partner/invite/accept",
});
assert.equal(inviteNo.ok, true);
if (inviteNo.ok) {
  assert.match(inviteNo.plainText, /Hei/);
  assert.doesNotMatch(inviteNo.plainText, /^[\s]*\n/);
}

const inviteDe = renderSalesPartnerSystemEmail({
  templateKey: "partner_invited",
  locale: "de",
  branding,
  variables: { company: "Example Co", greeting: "" },
  ctaHref: "/app/sales-partner/invite/accept",
});
assert.equal(inviteDe.ok, false);
if (!inviteDe.ok) assert.equal(inviteDe.reason, "missing_locale_copy");

console.log("sales-partner-commercial-product/commercial-product.contract.test.ts: ok");
