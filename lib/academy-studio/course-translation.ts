/**
 * Course translation planner — one course identity, GLC target locales.
 * Reuses the Global Language Center translation adapter. Paid calls stay closed.
 * Publisher path may include question/answer mapping; learner Kompis never receives keys.
 */

import { listKnowledgeTranslationTargetLocales } from "@/lib/platform-knowledge-evolution/admin/knowledge-locale-registry";
import type { LocaleRegistryOptions } from "@/lib/global-language-center/locale-registry";
import {
  estimateTranslationBatch,
  runTranslationBatch,
  TRANSLATION_ADAPTER_POLICY,
} from "@/lib/global-language-center/translation-adapter";
import type { TranslationUnitRecord } from "@/lib/global-language-center/types";
import type { AcademyCourse, AcademyModule, AcademyQuestion } from "@/lib/academy-studio/types";

export const COURSE_TRANSLATION_PROTECTED_KEYS = [
  "id",
  "course_id",
  "module_id",
  "question_id",
  "product_id",
  "product_key",
  "url",
  "href",
  "video_url",
  "image_url",
  "price",
  "currency",
] as const;

const ANSWER_KEY_FIELDS = [
  "correct",
  "is_correct",
  "correct_answer",
  "correct_option",
  "answer_key",
  "answer_keys",
  "correct_index",
] as const;

export type CourseTranslationScope = "course" | "chapter" | "questions";

export type CourseTranslationPlan = {
  courseId: string;
  sourceLocale: string;
  targetLocales: string[];
  scope: CourseTranslationScope;
  unitCount: number;
  examAnswerKeysIncluded: false;
  autoPublish: false;
  paidCallsAllowed: false;
  paidExecutionBlocked: true;
  unpublishedLocales: string[];
  dryRun: ReturnType<typeof estimateTranslationBatch> | null;
  translationStatus: "dry_run" | "blocked_paid_provider" | "unavailable";
};

function textUnit(
  key: string,
  localeId: string,
  sourceText: string,
): TranslationUnitRecord | null {
  const text = sourceText.trim();
  if (!text) return null;
  return {
    objectFamilyId: key,
    localeId,
    status: "missing",
    source: {
      namespace: "academy_course",
      key,
      sourceLocaleId: localeId,
      sourceVersion: "1",
      sourceHash: text,
    },
    translatedVersion: null,
    translatedHash: null,
    locked: false,
    updatedAt: null,
  };
}

function optionLabel(option: unknown): string {
  if (typeof option === "string") return option;
  if (!option || typeof option !== "object") return "";
  const row = option as Record<string, unknown>;
  for (const field of ["label", "text", "value", "title"]) {
    if (typeof row[field] === "string" && row[field].trim()) return row[field];
  }
  return "";
}

function moduleText(module: AcademyModule): string[] {
  const parts = [module.title];
  const content = module.content ?? {};
  for (const [key, value] of Object.entries(content)) {
    if ((COURSE_TRANSLATION_PROTECTED_KEYS as readonly string[]).includes(key)) continue;
    if ((ANSWER_KEY_FIELDS as readonly string[]).includes(key)) continue;
    if (typeof value === "string") parts.push(value);
  }
  return parts;
}

function questionText(question: AcademyQuestion): string[] {
  const parts = [question.prompt];
  for (const option of question.options ?? []) {
    const label = optionLabel(option);
    if (label) parts.push(label);
  }
  return parts;
}

export function collectCourseTranslationUnits(input: {
  course: AcademyCourse;
  sourceLocale: string;
  scope?: CourseTranslationScope;
  chapterId?: string | null;
}): TranslationUnitRecord[] {
  const scope = input.scope ?? "course";
  const units: TranslationUnitRecord[] = [];
  const push = (key: string, text: string) => {
    const unit = textUnit(key, input.sourceLocale, text);
    if (unit) units.push(unit);
  };

  if (scope === "course" || scope === "chapter") {
    if (scope === "course") {
      push(`${input.course.id}:title`, input.course.title);
      push(`${input.course.id}:description`, input.course.description);
      push(`${input.course.id}:objective`, input.course.objective);
    }
    for (const courseModule of input.course.modules) {
      if (input.chapterId && courseModule.id !== input.chapterId) continue;
      for (const [index, text] of moduleText(courseModule).entries()) {
        push(`${input.course.id}:module:${courseModule.id}:${index}`, text);
      }
    }
  }

  if (scope === "course" || scope === "questions") {
    for (const question of input.course.questions) {
      for (const [index, text] of questionText(question).entries()) {
        push(`${input.course.id}:question:${question.id}:${index}`, text);
      }
    }
  }

  return units;
}

export function courseContainsExamAnswerKeys(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some((item) => courseContainsExamAnswerKeys(item));
  const row = value as Record<string, unknown>;
  for (const key of Object.keys(row)) {
    if ((ANSWER_KEY_FIELDS as readonly string[]).includes(key)) return true;
    if (courseContainsExamAnswerKeys(row[key])) return true;
  }
  return false;
}

export function planCourseTranslation(input: {
  course: AcademyCourse;
  targetLocales: string[];
  localeOptions?: LocaleRegistryOptions;
  scope?: CourseTranslationScope;
  chapterId?: string | null;
  publishedLocales?: string[];
}): CourseTranslationPlan {
  const sourceLocale = (input.course.language || "en").trim().toLowerCase();
  const allowedTargets = new Set(
    listKnowledgeTranslationTargetLocales(sourceLocale, input.localeOptions).map((row) => row.id),
  );
  const targetLocales = [
    ...new Set(
      input.targetLocales
        .map((locale) => locale.trim().toLowerCase())
        .filter((locale) => locale && locale !== sourceLocale && allowedTargets.has(locale)),
    ),
  ];
  const units = collectCourseTranslationUnits({
    course: input.course,
    sourceLocale,
    scope: input.scope,
    chapterId: input.chapterId,
  });
  const firstTarget = targetLocales[0];
  const dryRun = firstTarget
    ? estimateTranslationBatch({ targetLocaleId: firstTarget, units, dryRun: true })
    : null;
  const translation = firstTarget
    ? runTranslationBatch({ targetLocaleId: firstTarget, units, dryRun: true })
    : null;
  const published = new Set((input.publishedLocales ?? [sourceLocale]).map((locale) => locale.toLowerCase()));

  return {
    courseId: input.course.id,
    sourceLocale,
    targetLocales,
    scope: input.scope ?? "course",
    unitCount: units.length,
    examAnswerKeysIncluded: false,
    autoPublish: false,
    paidCallsAllowed: TRANSLATION_ADAPTER_POLICY.paidCallsAllowed,
    paidExecutionBlocked: true,
    unpublishedLocales: targetLocales.filter((locale) => !published.has(locale)),
    dryRun,
    translationStatus: translation?.status === "dry_run" ? "dry_run" : firstTarget ? "unavailable" : "unavailable",
  };
}
