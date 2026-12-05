import assert from "node:assert/strict";
import {
  RECRUITMENT_EDITABLE_LOCALES,
  RECRUITMENT_KOMPIS_TRANSLATE_ACTIVATED,
  applyLocaleContentToDraft,
  emptyRecruitmentLocaleContent,
  extractLocaleContentFromDraft,
} from "./recruitment-locale-versions";
import { CUSTOMER_ACTIVE_LOCALE_ORDER } from "@/lib/i18n/customer-active-locale-registry";

assert.deepEqual([...RECRUITMENT_EDITABLE_LOCALES], [...CUSTOMER_ACTIVE_LOCALE_ORDER]);
assert.equal(RECRUITMENT_KOMPIS_TRANSLATE_ACTIVATED, false);

const empty = emptyRecruitmentLocaleContent();
assert.equal(empty.status, "draft");
assert.equal(empty.headline, "");

const draft = {
  companyDisplayName: "Acme",
  programDisplayName: "Acme sellers",
  headline: "Join us",
  intro: "Hello",
  benefitsText: "Benefits",
  supportContact: "support@example.com",
  destinationWebsiteUrl: "https://customer.example",
  termsUrl: "https://customer.example/terms",
  privacyUrl: "https://customer.example/privacy",
  logoPath: null,
  slugCandidate: "acme-sellers",
  status: "draft" as const,
  publicPath: null,
};

const extracted = extractLocaleContentFromDraft(draft);
assert.equal(extracted.headline, "Join us");
assert.equal(extracted.programDisplayName, "Acme sellers");

const switched = applyLocaleContentToDraft(draft, {
  ...emptyRecruitmentLocaleContent(),
  headline: "Bli med",
  programDisplayName: "Acme selgere",
  intro: "Hei",
  status: "draft",
});
assert.equal(switched.headline, "Bli med");
assert.equal(switched.companyDisplayName, "Acme");
assert.equal(switched.destinationWebsiteUrl, "https://customer.example");

console.log("recruitment-locale-versions.test.ts: ok");
