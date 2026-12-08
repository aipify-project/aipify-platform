/**
 * Academy Three Certifications — bank + selection contracts (no Core publish).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { LOCALES } from "@/lib/i18n/config";
import { scoreExam } from "../academy-quiz";
import { getAnswerKeyForQuestions } from "./answer-keys";
import { CSP_ACADEMY_EXAM_CONFIGS } from "./exam-config";
import { KOMPIS_BEDRIFT_QUESTION_BANK, KOMPIS_BEDRIFT_QUESTION_IDS } from "./kompis-bedrift-question-bank";
import { KOMPIS_WEB_QUESTION_IDS } from "./kompis-web-question-bank";
import { resolveAcademyProduct } from "./product-registry";
import { SALES_PARTNER_QUESTION_BANK, SALES_PARTNER_QUESTION_IDS } from "./sales-partner-question-bank";
import {
  buildPublicExamQuestions,
  selectExamVariant,
  selectExamVariantForProduct,
} from "./exam-selection";

test("Web bank and settings remain unchanged (25 ids, 15-from-25 rotation)", () => {
  assert.equal(KOMPIS_WEB_QUESTION_IDS.length, 25);
  assert.equal(CSP_ACADEMY_EXAM_CONFIGS.kompis_web.questionsPerAttempt, 15);
  assert.equal(CSP_ACADEMY_EXAM_CONFIGS.kompis_web.certificationLive, true);
  const v0 = selectExamVariant(0, KOMPIS_WEB_QUESTION_IDS);
  assert.equal(v0.questionIds.length, 15);
  assert.match(v0.variantId, /^kw_exam_v[123]$/);
});

test("Bedrift bank: 20 unique ids, full locale blocks, 20/20 selection", () => {
  assert.equal(KOMPIS_BEDRIFT_QUESTION_IDS.length, 20);
  assert.equal(new Set(KOMPIS_BEDRIFT_QUESTION_IDS).size, 20);
  const cfg = CSP_ACADEMY_EXAM_CONFIGS.kompis_bedrift;
  assert.equal(cfg.questionsPerAttempt, 20);
  assert.equal(cfg.certificationLive, false);
  assert.ok(cfg.policyNote);
  for (const q of KOMPIS_BEDRIFT_QUESTION_BANK) {
    assert.equal(q.productId, "kompis_bedrift");
    for (const locale of LOCALES) {
      assert.ok(q.question[locale].length > 0, `${q.id} missing ${locale}`);
      for (const opt of q.options) {
        assert.ok(opt.text[locale].length > 0, `${q.id}.${opt.id} missing ${locale}`);
      }
    }
  }
  const variant = selectExamVariantForProduct(0, KOMPIS_BEDRIFT_QUESTION_IDS, {
    mode: cfg.selectionMode,
    variantIdPrefix: cfg.variantIdPrefix,
    questionsPerAttempt: cfg.questionsPerAttempt,
    minBankSize: cfg.minBankSize,
  });
  assert.equal(variant.questionIds.length, 20);
  assert.equal(variant.variantId, "kb_exam_v1");
  const publicQs = buildPublicExamQuestions(variant.questionIds, KOMPIS_BEDRIFT_QUESTION_BANK, "no");
  assert.equal(publicQs.length, 20);
  assert.ok(!JSON.stringify(publicQs).includes("correct"));
});

test("Sales Partner bank: 20 unique ids, full locale blocks, 20/20 selection", () => {
  assert.equal(SALES_PARTNER_QUESTION_IDS.length, 20);
  assert.equal(new Set(SALES_PARTNER_QUESTION_IDS).size, 20);
  const cfg = CSP_ACADEMY_EXAM_CONFIGS.sales_partner;
  assert.equal(cfg.questionsPerAttempt, 20);
  assert.equal(cfg.certificationLive, false);
  for (const q of SALES_PARTNER_QUESTION_BANK) {
    assert.equal(q.productId, "sales_partner");
    for (const locale of LOCALES) {
      assert.ok(q.question[locale].length > 0, `${q.id} missing ${locale}`);
    }
  }
  const variant = selectExamVariantForProduct(1, SALES_PARTNER_QUESTION_IDS, {
    mode: cfg.selectionMode,
    variantIdPrefix: cfg.variantIdPrefix,
    questionsPerAttempt: cfg.questionsPerAttempt,
    minBankSize: cfg.minBankSize,
  });
  assert.equal(variant.questionIds.length, 20);
});

test("pass boundary 16/20 for draft products (80%)", () => {
  for (const productId of ["kompis_bedrift", "sales_partner"] as const) {
    const bundle = resolveAcademyProduct(productId)!;
    const variant = selectExamVariantForProduct(0, bundle.questionIds, {
      mode: bundle.config.selectionMode,
      variantIdPrefix: bundle.config.variantIdPrefix,
      questionsPerAttempt: bundle.config.questionsPerAttempt,
      minBankSize: bundle.config.minBankSize,
    });
    const key = getAnswerKeyForQuestions(variant.questionIds, productId);
    const answers = variant.questionIds.map((id, i) => ({
      questionId: id,
      selectedOptionId: i < 16 ? key[id] : "z",
    }));
    const pass = scoreExam(answers, key);
    assert.equal(pass.correct, 16);
    assert.equal(pass.total, 20);
    assert.equal(pass.passed, true);

    const failAnswers = variant.questionIds.map((id, i) => ({
      questionId: id,
      selectedOptionId: i < 15 ? key[id] : "z",
    }));
    const fail = scoreExam(failAnswers, key);
    assert.equal(fail.correct, 15);
    assert.equal(fail.passed, false);
  }
});

test("product registry resolves three tracks", () => {
  assert.equal(resolveAcademyProduct("kompis_web")?.config.courseKey, "kompis_web_v1");
  assert.equal(resolveAcademyProduct("kompis_bedrift")?.config.courseKey, "kompis_bedrift_v1");
  assert.equal(resolveAcademyProduct("sales_partner")?.config.courseKey, "sales_partner_v1");
  assert.equal(resolveAcademyProduct("unknown"), null);
});
