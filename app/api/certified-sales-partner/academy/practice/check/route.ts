import { NextResponse } from "next/server";
import { resolveAcademyProduct } from "@/lib/certified-sales-partner";
import { checkPracticeAnswer } from "@/lib/certified-sales-partner/academy/practice-feedback";
import { getExamKompisLockForUser } from "@/lib/certified-sales-partner/academy/exam-kompis-lock-server";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/lib/i18n/config";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";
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
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const lock = await getExamKompisLockForUser(user.id);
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
    if (!product) {
      return NextResponse.json({ error: "product_exam_not_available" }, { status: 400 });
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
