import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  PUBLIC_COMMERCIAL_CONVERSION_V12_ID,
  PUBLIC_COOKIE_LOCALE_HREFLANG_POLICY_V12,
  PUBLIC_JOURNEY_PURCHASE_CTA_ALLOWED,
  PUBLIC_PARTNER_CTA_SEPARATION_V12,
  PUBLIC_PARTNER_PROGRAM_DISTINCTION_V12,
  PUBLIC_SALES_JSON_LD_TYPES_V12,
  PUBLIC_V12_PRODUCTION_MERGE_GATE,
  assertPartnerCtaHrefsSeparated,
  assertPublicJourneyPurchaseGateClosed,
} from "./public-commercial-conversion-v12";
import { parseKompisWebSalesLabels } from "./kompis-web-sales/labels";
import {
  AIPIFY_WEBSITE_JSON_LD,
  buildKompisWebSalesJsonLdScripts,
} from "./kompis-web-sales/structured-data";
import { buildPublicCookieLocaleLanguages } from "./kompis-web-sales/sales-metadata";
import enMarketing from "../../locales/en/marketing.json";

assert.equal(
  PUBLIC_COMMERCIAL_CONVERSION_V12_ID,
  "AIPIFY_PUBLIC_COMMERCIAL_CONVERSION_AND_GLOBAL_SEO_MASTER_V12",
);
assert.equal(PUBLIC_JOURNEY_PURCHASE_CTA_ALLOWED, false);
assert.deepEqual(assertPublicJourneyPurchaseGateClosed(), {
  ok: true,
  purchaseCtaAllowed: false,
});
assert.equal(PUBLIC_V12_PRODUCTION_MERGE_GATE.purchaseCtaAllowed, false);
assert.equal(PUBLIC_V12_PRODUCTION_MERGE_GATE.productionProjectRef, "qbcqoixhrvhnuwphefvw");

assert.notEqual(
  PUBLIC_PARTNER_PROGRAM_DISTINCTION_V12.growthPartners.path,
  PUBLIC_PARTNER_PROGRAM_DISTINCTION_V12.certifiedSalesPartner.path,
);

assert.equal(PUBLIC_COOKIE_LOCALE_HREFLANG_POLICY_V12.emitFalseSameUrlHreflang, false);
assert.equal(Object.keys(buildPublicCookieLocaleLanguages("https://aipify.ai/")).length, 0);

const labels = parseKompisWebSalesLabels(enMarketing as Record<string, unknown>);
assert.equal(labels.hrefs.becomeSeller, "/growth-partners?lang=en#apply");
assert.equal(labels.hrefs.certifiedSalesPartner, "/certified-sales-partner?lang=en");
assert.ok(labels.hrefs.becomeSeller.startsWith(PUBLIC_PARTNER_CTA_SEPARATION_V12.growthPartnersApplyHref.split("#")[0]));
assert.ok(
  labels.hrefs.certifiedSalesPartner.startsWith(
    PUBLIC_PARTNER_CTA_SEPARATION_V12.certifiedSalesPartnerHref,
  ),
);
assert.equal(labels.growthPartners.certifiedPartnerCta, "");
assert.equal(labels.growthPartners.certifiedPartnerNote, "");
assert.deepEqual(
  assertPartnerCtaHrefsSeparated({
    becomeSeller: labels.hrefs.becomeSeller,
    certifiedSalesPartner: labels.hrefs.certifiedSalesPartner,
  }),
  { ok: true },
);

const pageSrc = readFileSync(
  join(process.cwd(), "components/marketing/kompis-web-sales/KompisWebSalesPage.tsx"),
  "utf8",
);
assert.match(pageSrc, /certifiedPartnerCta/);
assert.match(pageSrc, /certifiedPartnerNote/);
assert.match(pageSrc, /hrefs\.certifiedSalesPartner/);
assert.match(pageSrc, /kompis_web_sales_certified_sales_partner/);
assert.match(pageSrc, /kompis_web_sales_growth_partners_apply/);
assert.doesNotMatch(pageSrc, /kompis_web_sales_become_seller/);

const scripts = buildKompisWebSalesJsonLdScripts();
assert.equal(scripts.length, PUBLIC_SALES_JSON_LD_TYPES_V12.length);
const types = scripts.map((s) => (JSON.parse(s) as { "@type": string })["@type"]);
for (const expected of PUBLIC_SALES_JSON_LD_TYPES_V12) {
  assert.ok(types.includes(expected), `missing JSON-LD type ${expected}`);
}
assert.equal(AIPIFY_WEBSITE_JSON_LD.url, "https://aipify.ai/");
assert.deepEqual(AIPIFY_WEBSITE_JSON_LD.inLanguage, [
  "en",
  "no",
  "sv",
  "da",
  "pl",
  "uk",
  "es",
]);

for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"] as const) {
  const marketing = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/marketing.json`), "utf8"),
  ) as {
    kompisWebSales?: {
      growthPartners?: { certifiedPartnerCta?: string; certifiedPartnerNote?: string };
    };
  };
  const gp = marketing.kompisWebSales?.growthPartners;
  assert.equal(gp?.certifiedPartnerCta ?? "", "", `${locale} must not market a separate Certified Sales Partner offer`);
  assert.equal(gp?.certifiedPartnerNote ?? "", "", `${locale} must not market a separate Certified Sales Partner offer`);
}

console.log("public-commercial-conversion-v12.test.ts: ok");
