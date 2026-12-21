/**
 * SERVER-ONLY company-course exam start/submit against canonical csp_academy_questions.
 * Authorization uses the seller eligible catalog — never a client-supplied organization id.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { callCspRpc } from "@/lib/certified-sales-partner/core-rpc";
import {
  buildEligibleAcademyCatalog,
  CSP_LIST_ELIGIBLE_ACADEMY_COURSES_RPC,
} from "./eligible-academy-catalog";
import { enrichEligibleAcademyCatalogCompanyIssuers } from "./enrich-company-issuer";
import {
  loadCorePublicExamQuestions,
  loadPublishedCoreCourse,
  toCoreAnswersFromCompanyIds,
} from "./core-question-bank";
import { isCompanyAcademyProductKey } from "./product-key";

function rec(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export async function resolveAuthorizedCompanyCourse(input: {
  supabase: SupabaseClient;
  locale: string;
  productKey?: string | null;
  courseKey?: string | null;
}) {
  const { data, error } = await input.supabase.rpc(CSP_LIST_ELIGIBLE_ACADEMY_COURSES_RPC, {
    p_locale: input.locale,
  });
  if (error || data == null) return null;
  const catalog = await enrichEligibleAcademyCatalogCompanyIssuers(
    buildEligibleAcademyCatalog({
      locale: input.locale,
      blurbs: { kompis_web: "", kompis_bedrift: "", sales_partner: "" },
      corePayload: data,
    }),
  );
  const course = catalog.courses.find((row) => {
    if (row.issuer.kind !== "company") return false;
    if (input.productKey && row.productKey === input.productKey) return true;
    if (input.courseKey && row.courseKey === input.courseKey) return true;
    return false;
  });
  if (!course) return null;
  const core = await loadPublishedCoreCourse({
    courseKey: course.courseKey,
    productKey: course.productKey,
  });
  if (!core || core.issuerKind !== "company") return null;
  return { catalogCourse: course, core };
}

export async function startCompanyAcademyExam(input: {
  supabase: SupabaseClient;
  locale: string;
  productKey: string;
  mode: "practice" | "certification";
}) {
  if (!isCompanyAcademyProductKey(input.productKey)) {
    return { ok: false as const, error: "product_exam_not_available" };
  }
  const resolved = await resolveAuthorizedCompanyCourse({
    supabase: input.supabase,
    locale: input.locale,
    productKey: input.productKey,
  });
  if (!resolved) return { ok: false as const, error: "course_not_authorized" };
  const questions = await loadCorePublicExamQuestions(resolved.core.id, input.locale);
  if (questions.length === 0) {
    return { ok: false as const, error: "academy_questions_not_loaded" };
  }
  if (!Number.isFinite(resolved.core.passScore)) {
    return { ok: false as const, error: "exam_rules_unavailable" };
  }
  return {
    ok: true as const,
    courseKey: resolved.core.courseKey,
    productKey: resolved.catalogCourse.productKey,
    courseId: resolved.core.id,
    questions,
    passScorePct: resolved.core.passScore,
    issuer: resolved.catalogCourse.issuer,
    title: resolved.catalogCourse.title,
  };
}

export async function submitCompanyAcademyExam(input: {
  supabase: SupabaseClient;
  locale: string;
  courseKey: string;
  productKey: string;
  mode: "practice" | "certification";
  answers: ReadonlyMap<string, string>;
}) {
  const resolved = await resolveAuthorizedCompanyCourse({
    supabase: input.supabase,
    locale: input.locale,
    productKey: input.productKey,
    courseKey: input.courseKey,
  });
  if (!resolved) return { ok: false as const, error: "course_not_authorized" };

  const questions = await loadCorePublicExamQuestions(resolved.core.id, input.locale);
  if (questions.length === 0) {
    return { ok: false as const, error: "academy_questions_not_loaded" };
  }
  const allowed = new Set(questions.map((q) => q.id));
  for (const id of input.answers.keys()) {
    if (!allowed.has(id)) return { ok: false as const, error: "answer_not_part_of_exam" };
  }

  if (input.mode !== "certification") {
    return {
      ok: true as const,
      persisted: false,
      course: resolved,
      scorePct: null as number | null,
      passed: false,
      certificationStatus: null as string | null,
      attemptId: null as string | null,
    };
  }

  const persist = await callCspRpc(input.supabase, "csp_record_academy_attempt", {
    p_course_id: resolved.core.id,
    p_score_pct: 0,
    p_passed: false,
    p_answers: toCoreAnswersFromCompanyIds(input.answers),
  });
  if (!persist.ready) {
    return { ok: false as const, error: "core_not_ready" };
  }
  const core = rec(persist.data);
  if (core.error === "forbidden" || core.error === "unauthorized") {
    return { ok: false as const, error: "core_not_ready" };
  }
  if (core.found === false) {
    return {
      ok: false as const,
      error: typeof core.error === "string" ? core.error : "core_not_ready",
    };
  }

  return {
    ok: true as const,
    persisted: true,
    course: resolved,
    scorePct: typeof core.score_pct === "number" ? core.score_pct : null,
    passed: core.passed === true,
    certificationStatus: typeof core.certification_status === "string" ? core.certification_status : null,
    attemptId: typeof core.attempt_id === "string" ? core.attempt_id : null,
  };
}
