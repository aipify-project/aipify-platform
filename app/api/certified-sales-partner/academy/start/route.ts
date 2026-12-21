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
import { getCoreExamSessionForAuth } from "@/lib/certified-sales-partner/academy/exam-session-core";
import { corePositionToLocalQuestionIdForProduct } from "@/lib/certified-sales-partner/academy/core-mapping";
import { parseCompanyQuestionRef } from "@/lib/certified-sales-partner/academy/core-question-parse";
import { isCompanyAcademyProductKey } from "@/lib/certified-sales-partner/academy/product-key";
import {
  loadLiveAcademyExamRules,
  resolvePublishedPassScore,
} from "@/lib/certified-sales-partner/academy/live-exam-rules";
import {
  loadCompletePlatformCoreExam,
  publicQuestionsForIssuedIds,
} from "@/lib/certified-sales-partner/academy/platform-core-exam";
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
    if (
      !isCompanyAcademyProductKey(productKey) &&
      !gate.access.learner.trainingStatus
    ) {
      return NextResponse.json({ error: "exam_start_unavailable" }, { status: 403 });
    }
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
        return NextResponse.json({ error: "exam_start_unavailable" }, { status });
      }

      let examKompisLock:
        | { active: true; reason: string; expires_at: number }
        | { active: false; reason: null; expires_at: null } = {
        active: false,
        reason: null,
        expires_at: null,
      };
      let companyQuestions = company.questions;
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
        let issuedPositions = lock.issuedPositions;
        if (issuedPositions.length === 0) {
          const session = await getCoreExamSessionForAuth(user.id);
          if (session.available && session.active) {
            issuedPositions = session.issuedPositions;
          }
        }
        if (issuedPositions.length > 0) {
          const issued = new Set(issuedPositions);
          companyQuestions = company.questions.filter((question) => {
            const ref = parseCompanyQuestionRef(question.id);
            return ref.position != null && issued.has(ref.position);
          });
          if (companyQuestions.length !== issuedPositions.length) {
            return NextResponse.json({ error: "exam_start_unavailable" }, { status: 503 });
          }
        }
      }

      return NextResponse.json({
        course_key: company.courseKey,
        product_key: company.productKey,
        mode: examMode,
        variantId: `company_${company.courseKey}`,
        attemptIndex: 0,
        locale,
        questions: companyQuestions,
        total: companyQuestions.length,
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

    const liveExamRules = await loadLiveAcademyExamRules(product.config.courseKey);
    const publishedPassScore = resolvePublishedPassScore({
      livePassScore: liveExamRules.passScorePct,
      fallbackPassScore: product.config.passScorePct,
    });
    if (!Number.isFinite(publishedPassScore)) {
      return NextResponse.json({ error: "exam_rules_unavailable" }, { status: 503 });
    }

    const variant = selectExamVariantForProduct(attemptIndex, product.questionIds, {
      mode: product.config.selectionMode,
      variantIdPrefix: product.config.variantIdPrefix,
      questionsPerAttempt: product.config.questionsPerAttempt,
      minBankSize: product.config.minBankSize,
    });
    let issuedQuestionIds = variant.questionIds;
    let issuedVariantId = variant.variantId;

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
      let issuedPositions = lock.issuedPositions;
      let sessionId = lock.sessionId;
      if (issuedPositions.length === 0) {
        const session = await getCoreExamSessionForAuth(user.id);
        if (session.available && session.active) {
          issuedPositions = session.issuedPositions;
          sessionId = session.sessionId;
        }
      }
      if (issuedPositions.length > 0) {
        const mapped = issuedPositions
          .map((position) => corePositionToLocalQuestionIdForProduct(product.productId, position))
          .filter((id): id is string => Boolean(id));
        if (mapped.length !== issuedPositions.length) {
          return NextResponse.json({ error: "exam_start_unavailable" }, { status: 503 });
        }
        issuedQuestionIds = mapped;
        issuedVariantId = sessionId ? `core_${sessionId}` : issuedVariantId;
      }
    }

    const shuffleSeed = product.config.shuffleOptions
      ? `${issuedVariantId}:${attemptIndex}:${examMode}`
      : null;
    const coreExam = await loadCompletePlatformCoreExam({
      courseKey: product.config.courseKey,
      productKey: product.productId,
      locale,
      expectedBankSize: product.bank.length,
    });
    const coreIssued = coreExam
      ? publicQuestionsForIssuedIds(coreExam.questions, issuedQuestionIds)
      : null;
    const questions = coreIssued
      ? coreIssued.map((row) => {
          const source = product.bank.find((item) => item.id === row.id);
          return {
            id: row.id,
            difficulty: source?.difficulty ?? "medium",
            lessonId: source?.lessonId ?? "",
            question: row.prompt,
            options: row.options,
          };
        })
      : buildPublicExamQuestions(issuedQuestionIds, product.bank, locale, {
          shuffleOptionsSeed: shuffleSeed,
        });

    return NextResponse.json({
      course_key: product.config.courseKey,
      product_key: product.productId,
      mode: examMode,
      variantId: issuedVariantId,
      attemptIndex,
      locale,
      questions,
      total: questions.length,
      pass_score_pct: publishedPassScore,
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
