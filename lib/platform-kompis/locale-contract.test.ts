import assert from "node:assert/strict";
import test from "node:test";
import {
  PLATFORM_KOMPIS_LOCALE_CONTRACT,
  isBcp47LocaleTagFormat,
  listAuthoritativeEnabledLocalesForFaq,
} from "./locale-contract";

test("FAQ locales come from existing Language Center / APP registry only", () => {
  assert.equal(PLATFORM_KOMPIS_LOCALE_CONTRACT.competingSqlRegistryForbidden, true);
  const locales = listAuthoritativeEnabledLocalesForFaq();
  assert.ok(locales.includes("en"));
  assert.ok(locales.includes("no"));
  assert.ok(locales.includes("pl"));
  assert.ok(locales.includes("uk"));
  assert.ok(locales.includes("es"));
  assert.equal(locales.includes("xx" as never), false);
});

test("BCP 47 format guard accepts script/region and 3-letter language tags", () => {
  for (const tag of ["en", "no", "pl", "uk", "es", "yue", "zh-Hans", "zh-Hant-TW", "sr-Latn-RS", "en-US", "nb-NO"]) {
    assert.equal(isBcp47LocaleTagFormat(tag), true, tag);
  }
  for (const tag of ["", "e", "ENGLISH", "en_US", "zh-", "-US", "toolongscript-Latnm"]) {
    assert.equal(isBcp47LocaleTagFormat(tag), false, tag);
  }
});
