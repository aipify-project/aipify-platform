import assert from "node:assert/strict";
import {
  buildPublicKompisWebPricingAnswer,
  buildPublicSellerProgramAnswer,
  isPublicKompisWebPricingQuery,
  isPublicSellerProgramQuery,
} from "./public-catalog-answers";
import { containsUnresolvedTemplatePlaceholders } from "./answer-sanitize";

console.log("public-catalog-answers.test.ts");

assert.equal(isPublicKompisWebPricingQuery("What is included in the free plan for Buddy Web?"), true);
assert.equal(isPublicKompisWebPricingQuery("Hva koster Kompis Web?"), true);
assert.equal(isPublicKompisWebPricingQuery("Where is the login?"), false);
assert.equal(isPublicSellerProgramQuery("How do I become an Aipify Seller?"), true);
assert.equal(isPublicSellerProgramQuery("Hvordan blir jeg Aipify Seller?"), true);

const pricingEn = buildPublicKompisWebPricingAnswer("en");
assert.ok(pricingEn);
assert.match(pricingEn.answer, /150/);
assert.match(pricingEn.answer, /Buddy Web|Free/i);
assert.equal(containsUnresolvedTemplatePlaceholders(pricingEn.answer), false);
assert.doesNotMatch(pricingEn.answer, /\{planLabel\}/);

const pricingNo = buildPublicKompisWebPricingAnswer("no");
assert.ok(pricingNo);
assert.match(pricingNo.answer, /Kompis Web/);
assert.match(pricingNo.answer, /150/);

const seller = buildPublicSellerProgramAnswer("en");
assert.match(seller.answer, /Aipify Seller/);
assert.match(seller.answer, /Growth Partners/);
assert.ok(seller.actionKeys.includes("public.aipifySeller"));
assert.doesNotMatch(seller.answer, /\/aipify-seller/);
assert.ok((pricingEn?.actionKeys ?? []).includes("public.kompisWeb"));

assert.equal(containsUnresolvedTemplatePlaceholders("Hello {planLabel}"), true);
assert.equal(containsUnresolvedTemplatePlaceholders("Hello world"), false);

console.log("public-catalog-answers.test.ts: all assertions passed");
