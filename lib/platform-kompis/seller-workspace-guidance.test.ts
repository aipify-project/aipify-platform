import assert from "node:assert/strict";
import test from "node:test";
import {
  AIPIFY_OWN_SELLER_COMMISSION_RULES_EN,
  buildSellerWorkspaceGuidanceAnswer,
  isSellerOperationsQuery,
} from "./seller-workspace-guidance";

test("seller operations detector covers commission and sales-link phrasing", () => {
  assert.equal(isSellerOperationsQuery("How does commission work?"), true);
  assert.equal(isSellerOperationsQuery("Hvor ser jeg provisjon og oppgjør?"), true);
  assert.equal(isSellerOperationsQuery("Når får jeg utbetalt provisjonen?"), true);
  assert.equal(isSellerOperationsQuery("Where are my sales links?"), true);
  assert.equal(isSellerOperationsQuery("Where are my campaigns?"), true);
  assert.equal(isSellerOperationsQuery("What is the weather?"), false);
  assert.equal(isSellerOperationsQuery("Hva er Aipify Academy, og hvordan starter jeg opplæringen?"), false);
  assert.equal(isSellerOperationsQuery("Hvordan starter jeg Academy som sertifisert selger?"), true);
});

test("Aipify own seller guidance points to published product terms without inventing balances", () => {
  const answer = buildSellerWorkspaceGuidanceAnswer({
    workspace: "growth_partner",
    locale: "en",
    message: "How does my commission and settlement work?",
  });
  assert.ok(answer);
  assert.equal(answer!.sourceId, "aipify-own-seller-guidance");
  assert.match(answer!.answer, /published terms for each product and billing interval/i);
  assert.doesNotMatch(answer!.answer, /second paid period/i);
  assert.doesNotMatch(answer!.answer, /\bNOK\b|\bUSD\b|\d+[,.]?\d*\s*%/);
  assert.match(answer!.answer, /Exam answer keys are never shared/i);
  assert.match(AIPIFY_OWN_SELLER_COMMISSION_RULES_EN, /published terms for each product and billing interval/i);
});

test("merchant seller guidance stays tenant-scoped and never claims Aipify own program", () => {
  const answer = buildSellerWorkspaceGuidanceAnswer({
    workspace: "merchant_sales_partner",
    locale: "en",
    message: "Where do I see pending commission?",
  });
  assert.ok(answer);
  assert.equal(answer!.sourceId, "merchant-sales-partner-guidance");
  assert.match(answer!.answer, /tenant/i);
  assert.match(answer!.answer, /never Aipify’s own seller program|never Aipify's own seller program/i);
  assert.doesNotMatch(answer!.answer, /second paid period/);
  assert.doesNotMatch(answer!.answer, /\b\d{2,}\s*%/);
});

test("Norwegian own-seller guidance keeps contract language without amounts", () => {
  const answer = buildSellerWorkspaceGuidanceAnswer({
    workspace: "growth_partner",
    locale: "no",
    message: "Hvordan fungerer provisjon?",
  });
  assert.ok(answer);
  assert.match(answer!.answer, /publiserte vilkårene for hvert produkt og faktureringsintervall/i);
  assert.doesNotMatch(answer!.answer, /andre betalte periode/i);
  assert.doesNotMatch(answer!.answer, /\b\d+\s*kr\b/i);
});
