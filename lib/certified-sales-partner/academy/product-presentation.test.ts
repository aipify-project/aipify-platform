import assert from "node:assert/strict";
import test from "node:test";
import {
  ACADEMY_VISIBLE_PRODUCT_TABS,
  academyPassCorrectCount,
  buildAcademyProductPresentation,
} from "./product-presentation";

test("pass-correct counts match Web 12/15 and Bedrift/SP 16/20", () => {
  assert.equal(academyPassCorrectCount(15, 80), 12);
  assert.equal(academyPassCorrectCount(20, 80), 16);
});

test("product presentation is dynamic per track", () => {
  const web = buildAcademyProductPresentation("kompis_web", "en");
  const bedrift = buildAcademyProductPresentation("kompis_bedrift", "no");
  const sp = buildAcademyProductPresentation("sales_partner", "en");
  assert.equal(web.questionsPerAttempt, 15);
  assert.equal(web.passCorrect, 12);
  assert.equal(web.productName, "Kompis Web");
  assert.equal(bedrift.productName, "Kompis Bedrift");
  assert.equal(bedrift.questionsPerAttempt, 20);
  assert.equal(bedrift.passCorrect, 16);
  assert.ok(bedrift.lessons.length >= 6);
  assert.equal(sp.questionsPerAttempt, 20);
  assert.equal(sp.passCorrect, 16);
  assert.deepEqual([...ACADEMY_VISIBLE_PRODUCT_TABS], [
    "kompis_web",
    "kompis_bedrift",
    "sales_partner",
  ]);
});
