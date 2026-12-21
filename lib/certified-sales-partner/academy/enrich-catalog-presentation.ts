/**
 * SERVER-ONLY: fill catalog titles, issued exam sizes, and course pass rules
 * from live Core course rows. Does not read answer keys or invent counts.
 */
import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import type { EligibleAcademyCatalogResult, EligibleAcademyCourse } from "./eligible-academy-catalog";
import { issuedAcademyExamQuestionCount } from "./issued-exam-count";
import { academyPassCorrectCount } from "./product-presentation";
import { resolveAcademyCatalogTitle } from "./product-labels";

type LiveCourseMeta = {
  courseKey: string;
  productKey: string;
  storedCount: number;
  bankCount: number;
  passScorePct: number;
  titleBlocks: unknown;
};

function localizedTitleFromBlocks(blocks: unknown, locale: string): string {
  if (!blocks || typeof blocks !== "object" || Array.isArray(blocks)) return "";
  const map = blocks as Record<string, unknown>;
  const localized = map[locale] ?? map.en;
  return typeof localized === "string" ? localized.trim() : "";
}

async function loadLiveCourseMeta(): Promise<Map<string, LiveCourseMeta>> {
  const admin = createServiceRoleClient();
  const [{ data: courses }, { data: products }, { data: questions }] = await Promise.all([
    admin
      .from("csp_academy_courses")
      .select("id, course_key, product_id, exam_question_count, pass_score, title_blocks, published")
      .eq("published", true),
    admin.from("csp_sales_products").select("id, product_key"),
    admin.from("csp_academy_questions").select("course_id"),
  ]);

  const productKeyById = new Map<string, string>();
  for (const product of products ?? []) {
    if (typeof product.id === "string" && typeof product.product_key === "string") {
      productKeyById.set(product.id, product.product_key);
    }
  }

  const bankByCourseId = new Map<string, number>();
  for (const row of questions ?? []) {
    if (typeof row.course_id !== "string") continue;
    bankByCourseId.set(row.course_id, (bankByCourseId.get(row.course_id) ?? 0) + 1);
  }

  const byCourseKey = new Map<string, LiveCourseMeta>();
  for (const course of courses ?? []) {
    if (typeof course.course_key !== "string" || typeof course.id !== "string") continue;
    const productKey =
      (typeof course.product_id === "string" ? productKeyById.get(course.product_id) : null) ??
      course.course_key;
    byCourseKey.set(course.course_key, {
      courseKey: course.course_key,
      productKey,
      storedCount: typeof course.exam_question_count === "number" ? course.exam_question_count : 0,
      bankCount: bankByCourseId.get(course.id) ?? 0,
      passScorePct: typeof course.pass_score === "number" ? course.pass_score : Number.NaN,
      titleBlocks: course.title_blocks,
    });
  }
  return byCourseKey;
}

function applyLiveMeta(
  course: EligibleAcademyCourse,
  live: LiveCourseMeta | undefined,
  locale: string,
): EligibleAcademyCourse {
  const configuredTitle = live ? localizedTitleFromBlocks(live.titleBlocks, locale) : "";
  const title = resolveAcademyCatalogTitle({
    title: configuredTitle || course.title,
    productKey: course.productKey,
    courseKey: course.courseKey,
    locale,
  });
  const examQuestionCount = live
    ? issuedAcademyExamQuestionCount({
        productKey: course.productKey,
        storedCount: live.storedCount,
        bankCount: live.bankCount,
      })
    : course.examQuestionCount;
  const passScorePct =
    live && Number.isFinite(live.passScorePct) ? live.passScorePct : course.passScorePct;
  const passCorrect =
    examQuestionCount > 0 && Number.isFinite(passScorePct)
      ? academyPassCorrectCount(examQuestionCount, passScorePct)
      : course.passCorrect;

  return {
    ...course,
    title,
    examQuestionCount,
    passScorePct,
    passCorrect,
  };
}

export async function enrichEligibleAcademyCatalogPresentation(
  catalog: EligibleAcademyCatalogResult,
  locale: string,
): Promise<EligibleAcademyCatalogResult> {
  if (!catalog.ready || catalog.courses.length === 0) return catalog;
  let live = new Map<string, LiveCourseMeta>();
  try {
    live = await loadLiveCourseMeta();
  } catch {
    live = new Map();
  }
  return {
    ...catalog,
    courses: catalog.courses.map((course) =>
      applyLiveMeta(course, live.get(course.courseKey), locale),
    ),
  };
}
