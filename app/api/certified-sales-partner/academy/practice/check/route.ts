import { NextResponse } from "next/server";
import { resolveAcademyProduct } from "@/lib/certified-sales-partner";
import { checkPracticeAnswer } from "@/lib/certified-sales-partner/academy/practice-feedback";
import { getExamKompisLockForUser } from "@/lib/certified-sales-partner/academy/exam-kompis-lock-server";
import { requireCspAcademyApiAccess } from "@/lib/certified-sales-partner/academy/api-access";
import { resolveAuthorizedCompanyCourse } from "@/lib/certified-sales-partner/academy/company-exam";
import { checkCorePracticeAnswer, loadPublishedCoreCourse } from "@/lib/certified-sales-partner/academy/core-question-bank";
import { loadCompletePlatformCoreExam } from "@/lib/certified-sales-partner/academy/platform-core-exam";
import { localQuestionIdToCorePosition } from "@/lib/certified-sales-partner/academy/core-mapping";
import { isCompanyAcademyProductKey } from "@/lib/certified-sales-partner/academy/product-key";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/lib/i18n/config";
import { getLocale } from "@/lib/i18n/get-locale";
import type { CspAcademyProductId, CspExamOptionId } from "@/lib/certified-sales-partner/academy/types";

const OPTION_IDS: readonly CspExamOptionId[] = ["a", "b", "c", "d"];

function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

function isOptionId(value: unknown): value is CspExamOptionId {
  return typeof value === "string" && (OPTION_IDS as readonly string[]).includes(value);
}

/**
 * Confirms one practice-quiz answer. Returns correctness + explanation only for practice mode.
 * Refuses while an official certification exam lock is active for this user.
 */
export async function POST(request: Request) {
  try {
    const gate = await requireCspAcademyApiAccess();
    if (!gate.ok) return gate.response;

    const lock = await getExamKompisLockForUser(gate.access.userId);
    if (lock.active && lock.payload?.mode === "certification") {
      return NextResponse.json(
        { error: "official_exam_in_progress", message: "Practice feedback is unavailable during the official exam." },
        { status: 423 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      product_key?: unknown;
      question_id?: unknown;
      selected_option_id?: unknown;
      locale?: unknown;
    };

    const productKey =
      typeof body.product_key === "string" && body.product_key ? body.product_key : "";
    const product = resolveAcademyProduct(productKey);
    if (product && !gate.access.learner.trainingStatus) {
      return NextResponse.json({ error: "practice_not_allowed" }, { status: 403 });
    }
    if (!product) {
      if (!isCompanyAcademyProductKey(productKey)) {
        return NextResponse.json({ error: "product_exam_not_available" }, { status: 400 });
      }
      if (typeof body.question_id !== "string" || !body.question_id) {
        return NextResponse.json({ error: "invalid_question_id" }, { status: 400 });
      }
      if (!isOptionId(body.selected_option_id)) {
        return NextResponse.json({ error: "invalid_option_id" }, { status: 400 });
      }
      const locale: Locale = isLocale(body.locale)
        ? body.locale
        : ((await getLocale().catch(() => DEFAULT_LOCALE)) as Locale);
      const resolved = await resolveAuthorizedCompanyCourse({
        supabase: gate.access.supabase,
        locale,
        productKey: productKey.trim().toLowerCase(),
      });
      if (!resolved) {
        return NextResponse.json({ error: "course_not_authorized" }, { status: 403 });
      }
      const result = await checkCorePracticeAnswer({
        courseId: resolved.core.id,
        questionId: body.question_id,
        selectedOptionId: body.selected_option_id,
      });
      if ("error" in result) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      return NextResponse.json({
        mode: "practice",
        correct: result.correct,
        correct_option_id: result.correctOptionId,
        explanation: "",
        source_ref: null,
        issues_certificate: false,
      });
    }

    if (typeof body.question_id !== "string" || !body.question_id) {
      return NextResponse.json({ error: "invalid_question_id" }, { status: 400 });
    }
    if (!isOptionId(body.selected_option_id)) {
      return NextResponse.json({ error: "invalid_option_id" }, { status: 400 });
    }

    let locale: Locale = DEFAULT_LOCALE;
    if (isLocale(body.locale)) {
      locale = body.locale;
    } else if (body.locale === undefined) {
      const resolved = await getLocale().catch(() => DEFAULT_LOCALE);
      locale = isLocale(resolved) ? resolved : DEFAULT_LOCALE;
    } else {
      return NextResponse.json({ error: "invalid_locale" }, { status: 400 });
    }

    const coreExam = await loadCompletePlatformCoreExam({
      courseKey: product.config.courseKey,
      productKey: product.productId,
      locale,
      expectedBankSize: product.bank.length,
    });
    if (coreExam) {
      const position = localQuestionIdToCorePosition(body.question_id);
      const coreCourse = await loadPublishedCoreCourse({ courseKey: product.config.courseKey });
      if (!coreCourse || position == null) {
        return NextResponse.json({ error: "unknown_question" }, { status: 400 });
      }
      const coreResult = await checkCorePracticeAnswer({
        courseId: coreCourse.id,
        questionId: `cq_${String(position).padStart(2, "0")}`,
        selectedOptionId: body.selected_option_id,
      });
      if ("error" in coreResult) {
        return NextResponse.json({ error: coreResult.error }, { status: 400 });
      }
      return NextResponse.json({
        mode: "practice",
        correct: coreResult.correct,
        correct_option_id: coreResult.correctOptionId,
        explanation: "",
        source_ref: null,
        issues_certificate: false,
      });
    }

    const result = checkPracticeAnswer({
      productId: product.productId as CspAcademyProductId,
      questionId: body.question_id,
      selectedOptionId: body.selected_option_id,
      locale,
    });

    if ("error" in result) {
      const status = result.error === "practice_not_allowed" ? 403 : 400;
      return NextResponse.json({ error: result.error }, { status });
    }

    return NextResponse.json({
      mode: "practice",
      correct: result.correct,
      correct_option_id: result.correctOptionId,
      explanation: result.explanation,
      source_ref: result.sourceRef,
      issues_certificate: false,
    });
  } catch {
    return NextResponse.json({ error: "practice_check_failed" }, { status: 500 });
  }
}
