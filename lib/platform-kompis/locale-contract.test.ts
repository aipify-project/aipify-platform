import assert from "node:assert/strict";
import test from "node:test";
import {
  PLATFORM_KOMPIS_LOCALE_CONTRACT,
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
