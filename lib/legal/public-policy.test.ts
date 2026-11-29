import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PUBLIC_LEGAL_ROUTES, parsePublicLegalDocument } from "./public-policy";
import { publicLegalControllerFacts } from "./public-policy";

const root = process.cwd();
const locales = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;

for (const locale of locales) {
  const raw = JSON.parse(readFileSync(join(root, "locales", locale, "legal-public.json"), "utf8"));
  for (const id of Object.keys(PUBLIC_LEGAL_ROUTES) as Array<keyof typeof PUBLIC_LEGAL_ROUTES>) {
    const view = parsePublicLegalDocument(raw, id);
    assert.ok(view.title.trim(), `${locale} ${id} title`);
    assert.ok(view.sections.length >= 4, `${locale} ${id} sections`);
    assert.ok(view.draftNotice.trim(), `${locale} ${id} draft notice`);
    const blob = view.sections.map((s) => s.body).join(" ");
    assert.doesNotMatch(blob, /ISO 27001|SOC 2|guaranteed refund|14-day cooling/i);
  }
}

const facts = publicLegalControllerFacts();
assert.equal(facts.legalCompanyName, "Aipify Group AS");
assert.equal(facts.organizationNumber, "937978960");
assert.equal(facts.organizationNumberDisplay, "937 978 960");
assert.equal(facts.registeredOfficeStreet, "Daniel Hansens gate 7");
assert.match(facts.headquartersAddress, /Daniel Hansens gate 7/);
assert.equal(facts.website, "https://aipify.ai");

console.log("lib/legal/public-policy.test.ts: ok");
