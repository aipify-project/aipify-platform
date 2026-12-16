import assert from "node:assert/strict";
import {
  isAppDesignPackActivationQuery,
  isAppEntitlementProductsQuery,
} from "./app-entitlement-products";
import {
  buildPlatformAdminGuidanceAnswer,
  detectPlatformAdminGuidanceIntent,
  resolvePlatformAdminAnswerLocale,
} from "./platform-admin-answer-policy";

assert.equal(isAppEntitlementProductsQuery("Hvilke produkter kan jeg bruke?"), true);
assert.equal(isAppEntitlementProductsQuery("Which products can I use?"), true);
assert.equal(isAppEntitlementProductsQuery("What does Aipify cost?"), false);
assert.equal(isAppDesignPackActivationQuery("Hvordan aktiverer jeg Design Pack?"), true);
assert.equal(isAppDesignPackActivationQuery("Hvilke produkter kan jeg bruke?"), false);

assert.equal(
  detectPlatformAdminGuidanceIntent("Where do I open customer agreements and licenses?"),
  "customer_agreements_licenses",
);
assert.equal(
  detectPlatformAdminGuidanceIntent("Hvor åpner jeg kundeavtaler og lisenser?"),
  "customer_agreements_licenses",
);
assert.equal(
  detectPlatformAdminGuidanceIntent("Hvilke avtaler har vi med kundene våre?"),
  "customer_agreements_licenses",
);

const guidance = buildPlatformAdminGuidanceAnswer({
  intent: "customer_agreements_licenses",
  answerLocale: "en",
  menuLabels: {
    salesFinance: "Sales and finance",
    agreements: "Customer agreements",
    modules: "Modules",
    licenses: "License registry",
  },
});
assert.match(guidance.answer, /Sales and finance → Customer agreements/);
assert.match(guidance.answer, /Modules → License registry/);
assert.doesNotMatch(guidance.answer, /invent agreement rows/i);
assert.deepEqual(guidance.actionKeys, ["platform.subscriptions", "platform.licenses"]);
assert.equal(guidance.sources.length, 2);

assert.equal(
  detectPlatformAdminGuidanceIntent("Hvor legger jeg inn provisjon?"),
  "seller_commission_rates",
);
assert.equal(
  resolvePlatformAdminAnswerLocale({
    message: "Hvor legger jeg inn provisjon?",
    uiLocale: "en",
  }),
  "no",
);

assert.equal(
  resolvePlatformAdminAnswerLocale({
    message: "Where do I open customer agreements and licenses?",
    uiLocale: "no",
  }),
  "en",
);

console.log("platform-kompis functional-final-correction-v3: PASS");
