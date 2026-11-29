import assert from "node:assert/strict";
import {
  SALES_PARTNER_BRANDING_WRITES_ACTIVATED,
  SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED,
  SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE,
  SALES_PARTNER_COMMERCIAL_SALES_ROUTE,
} from "./constants";
import {
  SALES_PARTNER_BRANDING_SQL_CANDIDATE_SHA256,
  isSalesPartnerBrandingWritesActivated,
  salesPartnerBrandingCoreStatus,
} from "./branding-core";
import { presentSalesPartnerCatalogLevels } from "./catalog-pricing";
import { buildSalesPartnerOnboardingModel } from "./onboarding";
import { buildSalesPartnerSalesPageModel } from "./sales-page";
import {
  defaultSalesPartnerWhiteLabel,
  validateSalesPartnerWhiteLabel,
} from "./white-label";
import {
  SALES_PARTNER_EMAIL_TEMPLATES,
  renderSalesPartnerSystemEmail,
} from "./email-templates";

assert.equal(SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED, false);
assert.equal(SALES_PARTNER_BRANDING_WRITES_ACTIVATED, false);
assert.equal(isSalesPartnerBrandingWritesActivated(), false);
assert.equal(SALES_PARTNER_COMMERCIAL_SALES_ROUTE, "/app/store/sales-partner");
assert.equal(SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE, "/app/settings/sales-partner/onboarding");
assert.match(SALES_PARTNER_BRANDING_SQL_CANDIDATE_SHA256, /^[a-f0-9]{64}$/);
assert.equal(salesPartnerBrandingCoreStatus().writesActivated, false);
assert.equal(salesPartnerBrandingCoreStatus().environment, "fail_closed");

const empty = presentSalesPartnerCatalogLevels([]);
assert.ok(empty.every((row) => row.priceAvailable === false));
assert.ok(empty.every((row) => row.checkoutAllowed === false));

const page = buildSalesPartnerSalesPageModel();
assert.equal(page.checkout.productionClosed, true);
assert.equal(page.purchaseUiAllowed, false);
assert.equal(page.freeCspSeparate, true);
assert.equal(page.sameFeaturesCapacityDiffers, true);
assert.equal(page.onboardingRoute, SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE);
assert.equal(page.marketplaceRoute, "/app/store");

const onboarding = buildSalesPartnerOnboardingModel();
assert.equal(onboarding.licenseActive, false);
assert.equal(onboarding.emptyReason, "license_not_verified");
assert.ok(onboarding.steps.length >= 8);
assert.ok(
  onboarding.steps.every((s) =>
    s.status === "pending" || s.status === "blocked" || s.status === "unavailable",
  ),
);

const branding = defaultSalesPartnerWhiteLabel("Example Co", "Partners");
assert.equal(branding.allowRemoveVendorAttribution, false);
const valid = validateSalesPartnerWhiteLabel(branding);
assert.equal(valid.ok, true);
const invalid = validateSalesPartnerWhiteLabel({ ...branding, primaryColor: "bad" });
assert.equal(invalid.ok, false);
if (!invalid.ok) assert.ok(invalid.issues.includes("invalid_primary_color"));

assert.ok(SALES_PARTNER_EMAIL_TEMPLATES.length >= 10);
const key = SALES_PARTNER_EMAIL_TEMPLATES.find((t) => t.key === "partner_welcome")?.key
  ?? SALES_PARTNER_EMAIL_TEMPLATES[0]!.key;
const rendered = renderSalesPartnerSystemEmail({
  templateKey: key,
  locale: "en",
  branding,
  ctaHref: "https://app.aipify.ai/app/sales-partner",
  variables: { seller_name: "Alex" },
});
assert.equal(rendered.ok, true);
if (rendered.ok) {
  assert.match(rendered.html, /Product of Aipify/);
  assert.equal(rendered.sendActivated, false);
}

console.log("sales-partner-commercial-product/commercial-product.test.ts: ok");
