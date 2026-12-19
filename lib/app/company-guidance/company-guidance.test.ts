import assert from "node:assert/strict";
import { isEstablishmentCountryCode, normalizeEstablishmentCountry } from "./countries";
import { parseEstablishmentCountryMetadata } from "./metadata";
import { companyGuidanceCoverage, companyGuidanceKompisQuery } from "./sources";

assert.equal(normalizeEstablishmentCountry("no"), "NO");
assert.equal(normalizeEstablishmentCountry("XX"), null);
assert.equal(isEstablishmentCountryCode("SE"), true);
assert.equal(parseEstablishmentCountryMetadata({ establishment_country: "pl" }), "PL");
assert.equal(companyGuidanceCoverage("NO").covered, true);
assert.equal(companyGuidanceCoverage("SE").sources.length > 0, true);
assert.equal(companyGuidanceCoverage("US").covered, false);
assert.match(companyGuidanceKompisQuery({ country: "NO", locale: "no", companionName: "Kompis" }), /Altinn/);
assert.doesNotMatch(companyGuidanceKompisQuery({ country: "US", locale: "en", companionName: "Buddy" }), /enkeltpersonforetak/i);

console.log("company-guidance.test.ts: ok");
