import assert from "node:assert/strict";
import test from "node:test";
import { localeBlock, pickLocale, pickLocaleDetails } from "./types";

const block = localeBlock(
  "English copy",
  "Norsk tekst",
  "Svensk text",
  "Dansk tekst",
  "Polski tekst",
  "Український текст",
  "Texto en español",
);

test("language variants resolve to the supported locale", () => {
  assert.equal(pickLocale(block, "en-US"), "English copy");
  assert.equal(pickLocale(block, "nb-NO"), "Norsk tekst");
  assert.equal(pickLocale(block, "sv-SE"), "Svensk text");
});

test("missing translations fall back to approved English and stay marked", () => {
  const picked = pickLocaleDetails(block, "fr-FR");
  assert.equal(picked.text, "English copy");
  assert.equal(picked.resolvedLocale, "en");
  assert.equal(picked.usedFallback, true);
});
