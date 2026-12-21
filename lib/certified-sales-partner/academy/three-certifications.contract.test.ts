/**
 * Academy Three Certifications — bank + selection contracts (no Core publish).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { LOCALES } from "@/lib/i18n/config";
import { scoreExam } from "../academy-quiz";
import { buildCertifiedSellerBadges } from "../signature-badge";
import { getAnswerKeyForQuestions } from "./answer-keys";
import { buildCertificateMeta } from "./certificate";
import { evaluateAcademySalesEligibility } from "./eligibility";
import { CSP_ACADEMY_EXAM_CONFIGS, resolveAcademyExamMode } from "./exam-config";
import { KOMPIS_BEDRIFT_LESSONS } from "./kompis-bedrift-lessons";
import { KOMPIS_BEDRIFT_QUESTION_BANK, KOMPIS_BEDRIFT_QUESTION_IDS } from "./kompis-bedrift-question-bank";
import { KOMPIS_WEB_QUESTION_IDS } from "./kompis-web-question-bank";
import { resolveAcademyProduct } from "./product-registry";
import { SALES_PARTNER_LESSONS } from "./sales-partner-lessons";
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
  assert.equal(cfg.certificationLive, true);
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
  assert.equal(cfg.certificationLive, true);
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
    const pass = scoreExam(answers, key, bundle.config.passScorePct);
    assert.equal(pass.correct, 16);
    assert.equal(pass.total, 20);
    assert.equal(pass.passed, true);

    const failAnswers = variant.questionIds.map((id, i) => ({
      questionId: id,
      selectedOptionId: i < 15 ? key[id] : "z",
    }));
    const fail = scoreExam(failAnswers, key, bundle.config.passScorePct);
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

test("live courses accept certification mode", () => {
  assert.equal(resolveAcademyExamMode(CSP_ACADEMY_EXAM_CONFIGS.kompis_web, "certification"), "certification");
  assert.equal(resolveAcademyExamMode(CSP_ACADEMY_EXAM_CONFIGS.kompis_bedrift, "certification"), "certification");
  assert.equal(resolveAcademyExamMode(CSP_ACADEMY_EXAM_CONFIGS.sales_partner, "certification"), "certification");
  assert.equal(resolveAcademyExamMode(CSP_ACADEMY_EXAM_CONFIGS.kompis_bedrift, "practice"), "practice");
});

test("option shuffle is deterministic and keeps option ids", () => {
  const ids = selectExamVariantForProduct(0, KOMPIS_BEDRIFT_QUESTION_IDS, {
    mode: "all_questions_v1",
    variantIdPrefix: "kb_exam",
    questionsPerAttempt: 20,
    minBankSize: 20,
  }).questionIds;
  const a = buildPublicExamQuestions(ids, KOMPIS_BEDRIFT_QUESTION_BANK, "en", {
    shuffleOptionsSeed: "seed-a",
  });
  const b = buildPublicExamQuestions(ids, KOMPIS_BEDRIFT_QUESTION_BANK, "en", {
    shuffleOptionsSeed: "seed-a",
  });
  const c = buildPublicExamQuestions(ids, KOMPIS_BEDRIFT_QUESTION_BANK, "en", {
    shuffleOptionsSeed: "seed-b",
  });
  assert.deepEqual(a[0].options.map((o) => o.id), b[0].options.map((o) => o.id));
  assert.equal(new Set(a[0].options.map((o) => o.id)).size, 4);
  // Different seeds may or may not change order; assert seed-a equals seed-a only.
  assert.ok(JSON.stringify(a[0].options) === JSON.stringify(b[0].options));
  void c;
});

test("multi-product certificate + multi signature badges", () => {
  const bedrift = buildCertificateMeta({
    fullName: "Ada Admin",
    passedAt: "2026-12-08T12:00:00.000Z",
    locale: "en",
    productId: "kompis_bedrift",
    certificateId: "kompis_bedrift-00000000-0000-4000-8000-000000000099",
  });
  assert.match(bedrift.productLabel, /Kompis Bedrift/);
  const badges = buildCertifiedSellerBadges({
    partnerActive: true,
    certifiedProductKeys: ["kompis_web", "kompis_bedrift", "sales_partner", "revoked_noise"],
    locale: "en",
  });
  assert.equal(badges.length, 3);
  assert.ok(badges.every((b) => b.show));
});

test("eligibility links missing certification to training", () => {
  const missing = evaluateAcademySalesEligibility({
    productKey: "kompis_bedrift",
    certifications: [{ productKey: "kompis_web", status: "passed" }],
    locale: "en",
  });
  assert.equal(missing.eligible, false);
  assert.equal(missing.reason, "certification_missing");
  assert.match(missing.certificationHref ?? "", /kompis_bedrift/);
  const ok = evaluateAcademySalesEligibility({
    productKey: "kompis_web",
    certifications: [{ productKey: "kompis_web", status: "passed" }],
  });
  assert.equal(ok.eligible, true);
});

test("draft training lessons exist for Bedrift and Sales Partner", () => {
  assert.equal(KOMPIS_BEDRIFT_LESSONS.length, 20);
  assert.equal(SALES_PARTNER_LESSONS.length, 20);
  assert.equal(KOMPIS_BEDRIFT_LESSONS[0].productId, "kompis_bedrift");
  assert.equal(SALES_PARTNER_LESSONS[0].productId, "sales_partner");
  assert.equal(KOMPIS_BEDRIFT_LESSONS[0].id, "kb_obj_01");
  assert.equal(SALES_PARTNER_LESSONS[19].id, "sp_obj_20");
});
