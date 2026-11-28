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
for (const path of PUBLIC_SITEMAP_PATHS_V10) {
  if (path === "") {
    assert.match(sitemapSrc, /path:\s*""/);
  } else {
    assert.match(sitemapSrc, new RegExp(`path:\\s*"${path.replace("/", "\\/")}"`));
  }
}
for (const path of PUBLIC_INTENTIONAL_NOINDEX_PATHS_V10) {
  assert.doesNotMatch(sitemapSrc, new RegExp(`path:\\s*"${path.replace("/", "\\/")}"`));
}

const langs = buildPublicCookieLocaleLanguages("https://aipify.ai/contact/support");
assert.equal(langs.en, "https://aipify.ai/contact/support");
assert.equal(langs.no, "https://aipify.ai/contact/support");
assert.equal(langs["x-default"], "https://aipify.ai/contact/support");
assert.equal(Object.keys(langs).length, 8);

assert.equal(PUBLIC_CUSTOMER_JOURNEY_V10_STEPS.length >= 8, true);

console.log("public-customer-journey-v10.test.ts: ok");
