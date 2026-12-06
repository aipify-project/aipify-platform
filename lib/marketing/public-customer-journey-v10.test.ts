import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  PUBLIC_CUSTOMER_JOURNEY_V10_STEPS,
  PUBLIC_INTENTIONAL_NOINDEX_PATHS_V10,
  PUBLIC_JOURNEY_PURCHASE_CTA_ALLOWED,
  PUBLIC_PARTNER_PROGRAM_DISTINCTION_V10,
  PUBLIC_SITEMAP_PATHS_V10,
  assertPublicJourneyPurchaseGateClosed,
  publicJourneyStepById,
} from "./public-customer-journey-v10";
import { buildPublicCookieLocaleLanguages } from "./kompis-web-sales/sales-metadata";
import {
  PUBLIC_COOKIE_LOCALE_HREFLANG_POLICY_V11,
  PUBLIC_JOURNEY_RELEASE_TARGETS_V11,
  publicJourneyCtaKind,
} from "./public-customer-journey-v11";
import {
  PUBLIC_MARKETING_RELEASE_TARGET_V11,
  hostRecordV11,
} from "./public-website-hosts-v11";

assert.equal(PUBLIC_JOURNEY_PURCHASE_CTA_ALLOWED, false);
assert.deepEqual(assertPublicJourneyPurchaseGateClosed(), {
  ok: true,
  purchaseCtaAllowed: false,
});

assert.ok(publicJourneyStepById("discover")?.path === "/");
assert.ok(publicJourneyStepById("establish_workspace")?.indexable === false);
assert.ok(publicJourneyStepById("authorized_checkout")?.notes.includes("false"));

assert.notEqual(
  PUBLIC_PARTNER_PROGRAM_DISTINCTION_V10.growthPartners.path,
  PUBLIC_PARTNER_PROGRAM_DISTINCTION_V10.certifiedSalesPartner.path,
);

const sitemapSrc = readFileSync(join(process.cwd(), "app/sitemap.ts"), "utf8");
assert.match(sitemapSrc, /PUBLIC_SEO_SITEMAP_PATHS/);
assert.ok(PUBLIC_SITEMAP_PATHS_V10.includes(""));
assert.ok(PUBLIC_SITEMAP_PATHS_V10.includes("/sales-partner"));
assert.ok(PUBLIC_SITEMAP_PATHS_V10.includes("/knowledge"));
assert.ok(PUBLIC_SITEMAP_PATHS_V10.includes("/company"));
for (const path of PUBLIC_INTENTIONAL_NOINDEX_PATHS_V10) {
  assert.equal(
    PUBLIC_SITEMAP_PATHS_V10.includes(path as (typeof PUBLIC_SITEMAP_PATHS_V10)[number]),
    false,
    `intentional noindex path must not be in sitemap SoT: ${path}`,
  );
}

// V11: no false same-URL hreflang
const langs = buildPublicCookieLocaleLanguages("https://aipify.ai/contact/support");
assert.equal(Object.keys(langs).length, 0);
assert.equal(PUBLIC_COOKIE_LOCALE_HREFLANG_POLICY_V11.emitFalseSameUrlHreflang, false);

assert.equal(PUBLIC_MARKETING_RELEASE_TARGET_V11.vercelProject, "aipify-platform-iz5z");
assert.equal(hostRecordV11("aipify.ai")?.vercelProject, "aipify-platform-iz5z");
assert.equal(hostRecordV11("app.aipify.ai")?.vercelProject, "aipify-platform");
assert.equal(PUBLIC_JOURNEY_RELEASE_TARGETS_V11.app.vercelProject, "aipify-platform");

const checkout = publicJourneyStepById("authorized_checkout");
assert.ok(checkout);
assert.equal(publicJourneyCtaKind(checkout), "gated_checkout");
assert.equal(publicJourneyCtaKind(publicJourneyStepById("establish_workspace")!), "establish");

assert.equal(PUBLIC_CUSTOMER_JOURNEY_V10_STEPS.length >= 8, true);

const homeMeta = readFileSync(
  join(process.cwd(), "lib/marketing/kompis-web-sales/sales-metadata.ts"),
  "utf8",
);
assert.doesNotMatch(homeMeta, /languages:\s*KOMPIS_WEB_SALES_HREFLANG/);
assert.match(homeMeta, /canonical:\s*KOMPIS_WEB_SALES_CANONICAL_URL/);

console.log("public-customer-journey-v10.test.ts: ok");
