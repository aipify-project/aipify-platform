/**
 * Generates the protected adoption payload from the existing Aipify Academy banks.
 * Does not include answer keys. Apply-time SQL copies Core answer keys.
 */
import fs from "node:fs";
import path from "node:path";
import { KOMPIS_WEB_QUESTION_BANK } from "../lib/certified-sales-partner/academy/kompis-web-question-bank";
import { KOMPIS_BEDRIFT_QUESTION_BANK } from "../lib/certified-sales-partner/academy/kompis-bedrift-question-bank";
import { SALES_PARTNER_QUESTION_BANK } from "../lib/certified-sales-partner/academy/sales-partner-question-bank";
import { KOMPIS_WEB_LESSONS } from "../lib/certified-sales-partner/academy/kompis-web-lessons";
import { KOMPIS_BEDRIFT_LESSONS } from "../lib/certified-sales-partner/academy/kompis-bedrift-lessons";
import { SALES_PARTNER_LESSONS } from "../lib/certified-sales-partner/academy/sales-partner-lessons";
import { academyCourseDisplayTitle } from "../lib/certified-sales-partner/academy/product-labels";
import type { CspAcademyExamQuestion, CspAcademyLesson, CspAcademyProductId } from "../lib/certified-sales-partner/academy/types";
import { localQuestionIdToCorePosition } from "../lib/certified-sales-partner/academy/core-mapping";

const LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;

function questionBlocks(question: CspAcademyExamQuestion) {
  const locales: Record<string, { prompt: string; options: Record<string, string> }> = {};
  for (const locale of LOCALES) {
    const options: Record<string, string> = {};
    for (const option of question.options) {
      options[option.id] = option.text[locale];
    }
    locales[locale] = { prompt: question.question[locale], options };
  }
  return {
    local_id: question.id,
    lesson_id: question.lessonId,
    difficulty: question.difficulty,
    source: "academy_studio_adoption",
    locales,
  };
}

function lessonModule(lesson: CspAcademyLesson) {
  const bodies: Record<string, string> = {};
  for (const locale of LOCALES) {
    bodies[locale] = lesson.body.map((paragraph) => paragraph[locale]).join("\n\n");
  }
  return {
    lesson_id: lesson.id,
    module_order: lesson.order,
    title: lesson.title.en,
    titles: lesson.title,
    body: bodies.en,
    bodies,
    contains_planned_catalog_facts: lesson.containsPlannedCatalogFacts,
  };
}

function coursePayload(
  productKey: CspAcademyProductId,
  courseKey: string,
  questions: readonly CspAcademyExamQuestion[],
  lessons: readonly CspAcademyLesson[],
) {
  return {
    product_key: productKey,
    course_key: courseKey,
    title: academyCourseDisplayTitle(productKey, "en"),
    titles: Object.fromEntries(LOCALES.map((locale) => [locale, academyCourseDisplayTitle(productKey, locale)])),
    lessons: lessons.map(lessonModule),
    questions: questions.map((question) => ({
      position: localQuestionIdToCorePosition(question.id),
      local_id: question.id,
      prompt: question.question.en,
      options: question.options.map((option) => ({ id: option.id, text: option.text.en })),
      question_blocks: questionBlocks(question),
    })),
  };
}

const payload = {
  courses: [
    coursePayload("kompis_web", "kompis_web_v1", KOMPIS_WEB_QUESTION_BANK, KOMPIS_WEB_LESSONS),
    coursePayload("kompis_bedrift", "kompis_bedrift_v1", KOMPIS_BEDRIFT_QUESTION_BANK, KOMPIS_BEDRIFT_LESSONS),
    coursePayload("sales_partner", "sales_partner_v1", SALES_PARTNER_QUESTION_BANK, SALES_PARTNER_LESSONS),
  ],
};

const out = path.join(process.cwd(), "supabase/candidates/20261221120000_academy_studio_csp_catalog_adoption_payload.json");
fs.writeFileSync(out, `${JSON.stringify(payload)}\n`);
console.log(
  JSON.stringify({
    courses: payload.courses.length,
    questions: payload.courses.reduce((sum, course) => sum + course.questions.length, 0),
    lessons: payload.courses.reduce((sum, course) => sum + course.lessons.length, 0),
  }),
);
