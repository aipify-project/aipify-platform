import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { resolveRecipientDecisionEmailLocale } from "./decision-email-locale";

test("decision mail prefers stored application locale, then recipient APP locale", () => {
  assert.equal(
    resolveRecipientDecisionEmailLocale({
      applicationPreferredLocale: "sv",
      userPreferredLocale: "no",
    }),
    "sv",
  );
  assert.equal(
    resolveRecipientDecisionEmailLocale({
      applicationPreferredLocale: null,
      userPreferredLocale: "no",
    }),
    "no",
  );
  assert.equal(
    resolveRecipientDecisionEmailLocale({
      applicationPreferredLocale: "",
      userPreferredLocale: "nb-NO",
    }),
    "no",
  );
  assert.equal(
    resolveRecipientDecisionEmailLocale({
      applicationPreferredLocale: null,
      userPreferredLocale: null,
      organizationDefaultLanguage: "da",
    }),
    "da",
  );
  assert.equal(resolveRecipientDecisionEmailLocale({}), null);
  assert.equal(
    resolveRecipientDecisionEmailLocale({
      applicationPreferredLocale: "de",
      userPreferredLocale: "no",
    }),
    "de",
  );
  assert.equal(
    resolveRecipientDecisionEmailLocale({
      applicationPreferredLocale: "not a locale",
      userPreferredLocale: "sv",
    }),
    "sv",
  );
});

test("decision mail source never uses admin browser locale or silent preferredLocale fallback", () => {
  const source = readFileSync(
    join(process.cwd(), "lib/growth-partner-signup/decision-email.ts"),
    "utf8",
  );
  assert.match(source, /loadPublicSellerDecisionEmailLocale/);
  assert.doesNotMatch(source, /preferredLocale \?\? "en"/);
  assert.doesNotMatch(source, /cookies\(|accept-language|getLocale\(/);
});
