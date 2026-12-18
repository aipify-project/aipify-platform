import { NextResponse } from "next/server";
import {
  assertKompisBlockedDuringExam,
  buildPublicExamQuestions,
  resolveAcademyExamMode,
  resolveAcademyProduct,
  selectExamVariantForProduct,
} from "@/lib/certified-sales-partner";
import {
  activateExamKompisLock,
  cancelPendingCompanionQueueForExamUser,
} from "@/lib/certified-sales-partner/academy/exam-kompis-lock-server";
import { requireCspAcademyApiAccess } from "@/lib/certified-sales-partner/academy/api-access";
import { startCompanyAcademyExam } from "@/lib/certified-sales-partner/academy/company-exam";
import { isCompanyAcademyProductKey } from "@/lib/certified-sales-partner/academy/product-key";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/lib/i18n/config";
import { getLocale } from "@/lib/i18n/get-locale";

const DEFAULT_PRODUCT_KEY = "kompis_web";
/** Upper bound — keeps rotation arithmetic sane; server does not persist attempts in practice mode. */
const MAX_ATTEMPT_INDEX = 999;

function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Starts an exam: returns the locale-resolved questions of one rotation variant.
 * The response carries NO answers and NO answer-key derived data. This route deliberately does
 * not import the server-only answer key.
 */
export async function POST(request: Request) {
  try {
    const gate = await requireCspAcademyApiAccess();
    if (!gate.ok) return gate.response;
    const supabase = gate.access.supabase;
    const user = { id: gate.access.userId };

    const body = (await request.json().catch(() => ({}))) as {
      product_key?: unknown;
      locale?: unknown;
      attempt_index?: unknown;
      mode?: unknown;
    };

    const productKey =
      typeof body.product_key === "string" && body.product_key ? body.product_key : DEFAULT_PRODUCT_KEY;
    const product = resolveAcademyProduct(productKey);
    if (!product) {
      if (!isCompanyAcademyProductKey(productKey)) {
        return NextResponse.json({ error: "product_exam_not_available" }, { status: 400 });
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

      const examMode = body.mode === "practice" ? "practice" : "certification";
      const company = await startCompanyAcademyExam({
        supabase,
        locale,
        productKey: productKey.trim().toLowerCase(),
        mode: examMode,
      });
      if (!company.ok) {
        const status = company.error === "academy_questions_not_loaded" ? 503 : 400;
        return NextResponse.json({ error: company.error }, { status });
      }

      let examKompisLock:
        | { active: true; reason: string; expires_at: number }
        | { active: false; reason: null; expires_at: null } = {
        active: false,
        reason: null,
        expires_at: null,
      };
      if (examMode === "certification") {
        const lock = await activateExamKompisLock({
          userId: user.id,
          productKey: company.productKey,
          courseKey: company.courseKey,
          mode: examMode,
          supabase,
        });
        if (!lock.ok) {
          return NextResponse.json(
            { error: "exam_lock_unavailable", kompis_help: assertKompisBlockedDuringExam() },
            { status: 503 },
          );
        }
        void cancelPendingCompanionQueueForExamUser(supabase, user.id);
        examKompisLock = {
          active: true,
          reason: "kompis_disabled_during_exam",
          expires_at: lock.payload.expiresAt,
        };
      }

      return NextResponse.json({
        course_key: company.courseKey,
        product_key: company.productKey,
        mode: examMode,
        variantId: `company_${company.courseKey}`,
        attemptIndex: 0,
        locale,
        questions: company.questions,
        total: company.questions.length,
        pass_score_pct: company.passScorePct,
        certification_live: true,
        issues_certificate: examMode === "certification",
        policy_note: null,
        kompis_help:
          examMode === "certification"
            ? assertKompisBlockedDuringExam()
            : { allowed: true as const, reason: null },
        exam_kompis_lock: examKompisLock,
      });
    }

    const examMode = resolveAcademyExamMode(
      product.config,
      typeof body.mode === "string" ? body.mode : undefined,
    );

    const attemptIndex = body.attempt_index === undefined ? 0 : body.attempt_index;
    if (
      typeof attemptIndex !== "number" ||
      !Number.isInteger(attemptIndex) ||
      attemptIndex < 0 ||
      attemptIndex > MAX_ATTEMPT_INDEX
    ) {
      return NextResponse.json({ error: "invalid_attempt_index" }, { status: 400 });
    }

    const maxAttempts = product.config.retake.maxAttempts;
    if (
      examMode === "certification" &&
      typeof maxAttempts === "number" &&
      attemptIndex >= maxAttempts
    ) {
      return NextResponse.json({ error: "max_attempts_exceeded" }, { status: 400 });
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

    const variant = selectExamVariantForProduct(attemptIndex, product.questionIds, {
      mode: product.config.selectionMode,
      variantIdPrefix: product.config.variantIdPrefix,
      questionsPerAttempt: product.config.questionsPerAttempt,
      minBankSize: product.config.minBankSize,
    });
    const shuffleSeed = product.config.shuffleOptions
      ? `${variant.variantId}:${attemptIndex}:${examMode}`
      : null;
    const questions = buildPublicExamQuestions(variant.questionIds, product.bank, locale, {
      shuffleOptionsSeed: shuffleSeed,
    });

    // Official certification only: authoritative Kompis pause (cookie + companion gate).
    // Practice mode keeps contextual Buddy help available (never answer keys).
    let examKompisLock:
      | { active: true; reason: string; expires_at: number }
      | { active: false; reason: null; expires_at: null } = {
      active: false,
      reason: null,
      expires_at: null,
    };

    if (examMode === "certification") {
      const lock = await activateExamKompisLock({
        userId: user.id,
        productKey: product.productId,
        courseKey: product.config.courseKey,
        mode: examMode,
        supabase,
      });
      if (!lock.ok) {
        return NextResponse.json(
          { error: "exam_lock_unavailable", kompis_help: assertKompisBlockedDuringExam() },
          { status: 503 },
        );
      }
      void cancelPendingCompanionQueueForExamUser(supabase, user.id);
      examKompisLock = {
        active: true,
        reason: "kompis_disabled_during_exam",
        expires_at: lock.payload.expiresAt,
      };
    }

    return NextResponse.json({
      course_key: product.config.courseKey,
      product_key: product.productId,
      mode: examMode,
      variantId: variant.variantId,
      attemptIndex,
      locale,
      questions,
      total: product.config.questionsPerAttempt,
      pass_score_pct: product.config.passScorePct,
      certification_live: product.config.certificationLive,
      issues_certificate: examMode === "certification" && product.config.certificationLive,
      policy_note: product.config.policyNote,
      kompis_help:
        examMode === "certification"
          ? assertKompisBlockedDuringExam()
          : { allowed: true as const, reason: null },
      exam_kompis_lock: examKompisLock,
    });
  } catch {
    return NextResponse.json({ error: "exam_start_failed" }, { status: 500 });
  }
}
