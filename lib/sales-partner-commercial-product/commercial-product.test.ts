import assert from "node:assert/strict";
import {
  SALES_PARTNER_BRANDING_WRITES_ACTIVATED,
  SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED,
  SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE,
  SALES_PARTNER_COMMERCIAL_SALES_ROUTE,
  SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED,
  GROWTH_PARTNER_EXISTING_APP_TENANT_ISOLATION_SHA256,
  SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED,
  SALES_PARTNER_WHITE_LABEL_LOGO,
} from "./constants";
import {
  SALES_PARTNER_BRANDING_SQL_CANDIDATE_SHA256,
  isSalesPartnerBrandingWritesActivated,
} from "./branding-core";
import { presentSalesPartnerCatalogLevels } from "./catalog-pricing";
import { buildSalesPartnerOnboardingModel } from "./onboarding";
import { buildSalesPartnerSalesPageModel } from "./sales-page";
import {
  defaultSalesPartnerWhiteLabel,
  inspectSalesPartnerLogoBytes,
  validateSalesPartnerWhiteLabel,
} from "./white-label";
import {
  SALES_PARTNER_EMAIL_TEMPLATES,
  renderSalesPartnerSystemEmail,
} from "./email-templates";
import {
  summarizeProductOfAipifyCoverage,
} from "@/lib/aipify-product-attribution/coverage-map";

assert.equal(SALES_PARTNER_COMMERCIAL_EMAIL_SEND_ACTIVATED, false);
assert.equal(SALES_PARTNER_EMAIL_STAGING_SEND_ACTIVATED, false);
assert.equal(SALES_PARTNER_PRODUCT_OF_AIPIFY_ATTRIBUTION_PERSISTENCE_ACTIVATED, false);
assert.equal(SALES_PARTNER_BRANDING_WRITES_ACTIVATED, true);
assert.match(GROWTH_PARTNER_EXISTING_APP_TENANT_ISOLATION_SHA256, /^[a-f0-9]{64}$/);
assert.equal(isSalesPartnerBrandingWritesActivated(), true);
assert.equal(SALES_PARTNER_COMMERCIAL_SALES_ROUTE, "/app/store/sales-partner");
assert.equal(SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE, "/app/settings/sales-partner/onboarding");
assert.ok(!SALES_PARTNER_WHITE_LABEL_LOGO.allowedMime.includes("image/svg+xml" as never));
assert.match(SALES_PARTNER_BRANDING_SQL_CANDIDATE_SHA256, /^[a-f0-9]{64}$/);

const empty = presentSalesPartnerCatalogLevels([]);
assert.ok(empty.every((row) => row.priceAvailable === false));
assert.ok(empty.every((row) => row.checkoutAllowed === false));

const page = buildSalesPartnerSalesPageModel();
assert.equal(page.checkout.productionClosed, true);
assert.equal(page.purchaseUiAllowed, false);
assert.equal(page.freeCspSeparate, true);
assert.equal(page.onboardingRoute, SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE);
assert.equal(page.marketplaceHref, "/app/store");
assert.equal(page.license.source, "unavailable");
assert.equal(page.sameFeaturesCapacityDiffers, true);
assert.ok(page.heroLogoSrc);

const onboarding = buildSalesPartnerOnboardingModel({ licenseActive: false });
assert.equal(onboarding.claimedComplete, false);
assert.ok(onboarding.steps.every((s) => s.status === "blocked_until_license"));
const onboardingActive = buildSalesPartnerOnboardingModel({ licenseActive: true });
assert.equal(onboardingActive.claimedComplete, false);
assert.ok(onboardingActive.steps.some((s) => s.status === "blocked_until_branding_writer"));

const branding = defaultSalesPartnerWhiteLabel("Example Co", "Partners");
assert.equal(branding.allowRemoveVendorAttribution, false);
assert.deepEqual(branding.programLocales, ["en", "no", "sv", "da", "pl", "uk", "es"]);
const valid = validateSalesPartnerWhiteLabel(branding);
assert.equal(valid.ok, true);
const missingLocales = validateSalesPartnerWhiteLabel({
  ...branding,
  programLocales: undefined,
});
assert.equal(missingLocales.ok, true);
if (missingLocales.ok) {
  assert.deepEqual(missingLocales.value.programLocales, ["en", "no", "sv", "da", "pl", "uk", "es"]);
}
const missingDefaultLocale = validateSalesPartnerWhiteLabel({
  ...branding,
  defaultLocale: undefined,
});
assert.equal(missingDefaultLocale.ok, false);
if (!missingDefaultLocale.ok) {
  assert.ok(missingDefaultLocale.issues.includes("default_locale_not_in_program"));
}
const invalid = validateSalesPartnerWhiteLabel({ ...branding, primaryColor: "bad" });
assert.equal(invalid.ok, false);
if (!invalid.ok) assert.ok(invalid.issues.includes("invalid_primary_color"));
const svgRejected = validateSalesPartnerWhiteLabel({
  ...branding,
  logoMime: "image/svg+xml",
  logoByteLength: 100,
});
assert.equal(svgRejected.ok, false);
const svgBytes = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>");
assert.equal(inspectSalesPartnerLogoBytes(svgBytes).ok, false);
const pngMagic = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
assert.equal(inspectSalesPartnerLogoBytes(pngMagic, "image/png").ok, true);

assert.ok(SALES_PARTNER_EMAIL_TEMPLATES.length >= 25);
assert.ok(SALES_PARTNER_EMAIL_TEMPLATES.some((t) => t.key === "invoice_receipt"));
assert.ok(SALES_PARTNER_EMAIL_TEMPLATES.some((t) => t.key === "employee_invitation"));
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

const coverage = summarizeProductOfAipifyCoverage();
assert.equal(coverage.globalClaimAllowed, false);
assert.ok(coverage.wired >= 3);

console.log("sales-partner-commercial-product/commercial-product.test.ts: ok");
