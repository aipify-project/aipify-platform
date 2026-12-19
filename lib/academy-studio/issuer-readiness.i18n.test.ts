import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;
const KEYS = [
  "title",
  "body",
  "missingLegalName",
  "missingOrganizationNumber",
  "missingCountry",
  "missingLogo",
  "missingCurrency",
  "openCompanyProfile",
  "openRecruitment",
  "openProducts",
  "requestChange",
  "askKompis",
  "kompisPrompt",
  "selectProductFamily",
  "productFamilyRequired",
  "productFamilyCourseExists",
  "noPublishedProducts",
] as const;

test("company Academy Studio issuer readiness copy exists in every active locale", () => {
  for (const locale of LOCALES) {
    const catalog = JSON.parse(
      readFileSync(`locales/${locale}/customer-app/customerCatalog.json`, "utf8"),
    ) as { academyIssuerReadiness?: Record<string, string> };
    const copy = catalog.academyIssuerReadiness;
    assert.ok(copy, `${locale} academyIssuerReadiness missing`);
    for (const key of KEYS) {
      assert.equal(typeof copy[key], "string");
      assert.ok(copy[key].trim().length > 0, `${locale}.${key} empty`);
    }
    if (locale !== "en") {
      assert.notEqual(copy.title, "Company details needed before certificates can be issued");
    }
    if (locale === "en" || locale === "pl" || locale === "uk" || locale === "es") {
      assert.match(copy.askKompis, /Buddy/);
      assert.doesNotMatch(copy.body, /Kompis/);
    }
    if (locale === "no" || locale === "sv" || locale === "da") {
      assert.match(copy.askKompis, /Kompis/);
    }
  }
});
