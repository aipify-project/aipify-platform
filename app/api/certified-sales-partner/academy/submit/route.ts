import { NextResponse } from "next/server";
import {
  assertKompisBlockedDuringExam,
  buildCertificateMeta,
  callCspRpc,
  deriveCspCertificateId,
  parsePartnerOverview,
  resolveAcademyExamMode,
  resolveAcademyProductByCourseKey,
  scoreExam,
  selectExamVariantForProduct,
  type CspExamAnswer,
} from "@/lib/certified-sales-partner";
// SERVER-ONLY: the answer key may only be imported by server routes — never by client components.
import { getAnswerKeyForQuestions } from "@/lib/certified-sales-partner/academy/server";
import { resolveCoreAcademyCourseId } from "@/lib/certified-sales-partner/academy/core-course";
import {
  corePositionToLocalQuestionIdForProduct,
  toCoreAnswersByPosition,
} from "@/lib/certified-sales-partner/academy/core-mapping";
import { getCoreExamSessionForAuth } from "@/lib/certified-sales-partner/academy/exam-session-core";
import { parseCompanyQuestionRef } from "@/lib/certified-sales-partner/academy/core-question-parse";
import { clearExamKompisLock } from "@/lib/certified-sales-partner/academy/exam-kompis-lock-server";
import { resolveCertificateIssuer } from "@/lib/certified-sales-partner/academy/certificate-issuer";
import { resolveCertificateIssuerFromCatalog } from "@/lib/certified-sales-partner/academy/certificate-issuer";
import { resolveCertificateRecipientForUser } from "@/lib/certified-sales-partner/academy/resolve-certificate-recipient";
import { requireCspAcademyApiAccess } from "@/lib/certified-sales-partner/academy/api-access";
import { preparePublicSellerSalesJourney } from "@/lib/platform/public-seller-canonical-csp";
import { submitCompanyAcademyExam } from "@/lib/certified-sales-partner/academy/company-exam";
import { isCompanyAcademyProductKey } from "@/lib/certified-sales-partner/academy/product-key";
import {
  loadLiveAcademyExamRules,
  resolvePublishedPassScore,
} from "@/lib/certified-sales-partner/academy/live-exam-rules";
import {
  loadCompletePlatformCoreExam,
  loadPlatformCoreAnswerKey,
} from "@/lib/certified-sales-partner/academy/platform-core-exam";
import { loadCallerPassedCertificate } from "@/lib/certified-sales-partner/academy/caller-certificate";
import { resolveAuthorizedCompanyIssuerIdentity } from "@/lib/certified-sales-partner/academy/company-issuer-identity";
import { deliverCspOnboardingEmailThrottled } from "@/lib/certified-sales-partner/onboarding-email";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/i18n/config";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ATTEMPT_INDEX = 999;
const MAX_ANSWERS = 50;
const DEFAULT_COURSE_KEY = "kompis_web_v1";

type PersistenceStatus = "persisted" | "core_not_ready" | "core_course_unavailable" | "core_score_mismatch";

function rec(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

/**
 * Exam submit — the server ALWAYS scores. Client scores are never trusted.
 *
 * Answer key: SERVER-ONLY Academy module (`getAnswerKeyForQuestions`). Never call
 * `csp_get_academy_answer_key` (retired / partner-leakage risk). Core persists via
 * `csp_record_academy_attempt`, which recomputes score from stored keys.
 *
 * Without a published Core course the score is still returned (practice) with
 * `certification_persisted:false`. Certification is NEVER claimed without a Core record.
 * The answer key is never returned to the client.
 */
export async function POST(request: Request) {
  try {
    const gate = await requireCspAcademyApiAccess();
    if (!gate.ok) return gate.response;
    const supabase = gate.access.supabase;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await request.json().catch(() => null)) as {
      course_key?: unknown;
      course_id?: unknown;
      product_key?: unknown;
      variant_id?: unknown;
      attempt_index?: unknown;
      locale?: unknown;
      mode?: unknown;
      answers?: unknown;
      /** Ignored — client scores are never trusted. */
      score_pct?: unknown;
    } | null;

    if (!body || !Array.isArray(body.answers)) {
      return NextResponse.json({ error: "answers_required" }, { status: 400 });
    }
    if (body.answers.length > MAX_ANSWERS) {
      return NextResponse.json({ error: "too_many_answers" }, { status: 400 });
    }

    const courseKey =
      typeof body.course_key === "string" && body.course_key ? body.course_key : DEFAULT_COURSE_KEY;
    const product = resolveAcademyProductByCourseKey(courseKey);
    if (!product) {
      const productKey =
        typeof body.product_key === "string" ? body.product_key.trim().toLowerCase() : "";
      if (!isCompanyAcademyProductKey(productKey)) {
        return NextResponse.json({ error: "unknown_course_key" }, { status: 400 });
      }

      const latest = new Map<string, string>();
      for (const raw of body.answers) {
        const a = rec(raw);
        if (typeof a.questionId !== "string" || typeof a.selectedOptionId !== "string") {
          return NextResponse.json({ error: "invalid_answer_shape" }, { status: 400 });
        }
        latest.set(a.questionId, a.selectedOptionId);
      }

      const locale =
        typeof body.locale === "string" && (LOCALES as readonly string[]).includes(body.locale)
          ? body.locale
          : DEFAULT_LOCALE;
      const examMode = body.mode === "practice" ? "practice" : "certification";
      if (examMode === "certification") {
        const session = await getCoreExamSessionForAuth(user.id);
        if (session.available && session.active && session.issuedPositions.length > 0) {
          const issued = new Set(session.issuedPositions);
          for (const id of latest.keys()) {
            const ref = parseCompanyQuestionRef(id);
            if (ref.position == null || !issued.has(ref.position)) {
              return NextResponse.json({ error: "answer_not_part_of_exam" }, { status: 400 });
            }
          }
          if (latest.size !== session.issuedPositions.length) {
            return NextResponse.json({ error: "answers_required" }, { status: 400 });
          }
        }
      }
      const company = await submitCompanyAcademyExam({
        supabase,
        locale,
        courseKey,
        productKey,
        mode: examMode,
        answers: latest,
      });
      await clearExamKompisLock(supabase, "submitted");
      if (!company.ok) {
        return NextResponse.json({ error: "exam_submit_unavailable" }, { status: 503 });
      }

      const scorePct = company.scorePct ?? 0;
      const passed = company.passed === true;
      const certificationPersisted =
        examMode === "certification" &&
        company.persisted &&
        passed &&
        company.certificationStatus === "passed";

      let certificate: ReturnType<typeof buildCertificateMeta> | null = null;
      if (certificationPersisted) {
        try {
          const passedCert = await loadCallerPassedCertificate({
            supabase,
            authUserId: user.id,
            productKey,
            locale,
          });
          const displayName = await resolveCertificateRecipientForUser({
            supabase,
            user,
            partnerDisplayName: passedCert?.partnerDisplayName ?? null,
          });
          const identity = passedCert?.issuerOrganizationId
            ? await resolveAuthorizedCompanyIssuerIdentity(passedCert.issuerOrganizationId)
            : null;
          const issuer = resolveCertificateIssuerFromCatalog({
            productKey,
            issuer: identity
              ? {
                  kind: "company",
                  legalName: identity.legalName,
                  organizationNumber: identity.organizationNumber,
                  country: identity.country,
                  logoUrl: identity.logoUrl,
                }
              : company.course.catalogCourse.issuer,
          });
          if (displayName && passedCert && issuer) {
            certificate = buildCertificateMeta(
              {
                fullName: displayName,
                passedAt: passedCert.passedAt,
                locale,
                productId: productKey,
                certificateId: passedCert.certificateId,
              },
              {
                company: issuer,
                issuerKind: issuer.kind,
                logoAssetName: issuer.logoAssetName,
                logoUrl: issuer.logoUrl,
                productName: company.course.catalogCourse.title,
              },
            );
          }
        } catch {
          certificate = null;
        }
      }

      return NextResponse.json({
        course_key: company.course.core.courseKey,
        product_key: productKey,
        mode: examMode,
        variantId: `company_${company.course.core.courseKey}`,
        attemptIndex: 0,
        scored: { scorePct, passed, correct: null, total: null },
        passed,
        scorePct,
        correct: null,
        total: null,
        pass_score_pct: company.course.core.passScore,
        certification_live: true,
        issues_certificate: certificationPersisted,
        policy_note: null,
        feedback: {
          outcome: passed ? "passed" : "not_passed",
          correct: null,
          total: null,
          lessons_to_review: [],
        },
        answer_source: "academy_core",
        backend_ready: company.persisted,
        persistence_status: company.persisted ? "persisted" : "core_not_ready",
        attempt_recorded: Boolean(company.attemptId),
        certification_persisted: certificationPersisted,
        certificate,
        kompis_help: { allowed: true, reason: null },
        exam_kompis_lock: { active: false },
      });
    }
    if (!gate.access.learner.trainingStatus) {
      return NextResponse.json({ error: "exam_submit_unavailable" }, { status: 403 });
    }
    if (
      typeof body.product_key === "string" &&
      body.product_key &&
      body.product_key !== product.productId
    ) {
      return NextResponse.json({ error: "product_course_mismatch" }, { status: 400 });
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

    const variant = selectExamVariantForProduct(attemptIndex, product.questionIds, {
      mode: product.config.selectionMode,
      variantIdPrefix: product.config.variantIdPrefix,
      questionsPerAttempt: product.config.questionsPerAttempt,
      minBankSize: product.config.minBankSize,
    });
    let examQuestionIds = variant.questionIds;
    let expectedVariantId = variant.variantId;
    if (examMode === "certification") {
      const session = await getCoreExamSessionForAuth(user.id);
      if (session.available && session.active && session.issuedPositions.length > 0) {
        const mapped = session.issuedPositions
          .map((position) => corePositionToLocalQuestionIdForProduct(product.productId, position))
          .filter((id): id is string => Boolean(id));
        if (mapped.length !== session.issuedPositions.length) {
          return NextResponse.json({ error: "exam_session_required" }, { status: 409 });
        }
        examQuestionIds = mapped;
        expectedVariantId = `core_${session.sessionId}`;
      }
    }
    if (body.variant_id !== undefined && body.variant_id !== expectedVariantId) {
      return NextResponse.json({ error: "variant_mismatch" }, { status: 400 });
    }

    // Latest answer per question; every submitted id must belong to this exam variant.
    const examIds = new Set(examQuestionIds);
    const latest = new Map<string, string>();
    for (const raw of body.answers) {
      const a = rec(raw);
      if (typeof a.questionId !== "string" || typeof a.selectedOptionId !== "string") {
        return NextResponse.json({ error: "invalid_answer_shape" }, { status: 400 });
      }
      if (!examIds.has(a.questionId)) {
        return NextResponse.json({ error: "answer_not_part_of_exam" }, { status: 400 });
      }
      latest.set(a.questionId, a.selectedOptionId);
    }
    const answers: CspExamAnswer[] = Array.from(latest, ([questionId, selectedOptionId]) => ({
      questionId,
      selectedOptionId,
    }));

    const kompis = assertKompisBlockedDuringExam();
    const courseId =
      (await resolveCoreAcademyCourseId(product.config.courseKey)) ??
      (typeof body.course_id === "string" && UUID_PATTERN.test(body.course_id) ? body.course_id : null);

    // 1) Prefer complete Core keys when the published bank has prompts; otherwise keep the current issued key.
    let answerKey: Record<string, string>;
    const coreExam = courseId
      ? await loadCompletePlatformCoreExam({
          courseKey: product.config.courseKey,
          productKey: product.productId,
          locale: typeof body.locale === "string" ? body.locale : "en",
          expectedBankSize: product.bank.length,
        })
      : null;
    const coreKey =
      coreExam != null
        ? await loadPlatformCoreAnswerKey(coreExam.courseId, product.productId, examQuestionIds)
        : null;
    if (coreKey) {
      answerKey = coreKey;
    } else {
      try {
        answerKey = getAnswerKeyForQuestions(examQuestionIds, product.productId);
      } catch {
        return NextResponse.json({ error: "answer_key_unavailable", kompis_help: kompis }, { status: 503 });
      }
    }

    // 2) Always server-score against the full exam (unanswered counts wrong).
    const publishedPassScore = resolvePublishedPassScore({
      livePassScore: (await loadLiveAcademyExamRules(product.config.courseKey)).passScorePct,
      fallbackPassScore: product.config.passScorePct,
    });
    if (!Number.isFinite(publishedPassScore)) {
      return NextResponse.json({ error: "exam_rules_unavailable", kompis_help: kompis }, { status: 503 });
    }
    const scored = scoreExam(answers, answerKey, publishedPassScore);

    // Pedagogical hint: lessons to revisit — never per-question correct answers.
    const lessonsToReview = Array.from(
      new Set(
        product.bank
          .filter((q) => examIds.has(q.id) && latest.get(q.id) !== answerKey[q.id])
          .map((q) => q.lessonId),
      ),
    ).sort();

    // 3) Persist via Core only for official certification mode on a live published course.
    // Practice and draft products never claim certification_persisted.
    let persistenceStatus: PersistenceStatus = courseId ? "core_not_ready" : "core_course_unavailable";
    let backendReady = false;
    let certificationPersisted = false;
    let attemptRecorded = false;
    let attemptId: string | null = null;

    if (examMode === "certification" && product.config.certificationLive && courseId) {
      const persist = await callCspRpc(supabase, "csp_record_academy_attempt", {
        p_course_id: courseId,
        p_score_pct: scored.scorePct,
        p_passed: scored.passed,
        p_answers: toCoreAnswersByPosition(latest),
      });
      if (persist.ready) {
        backendReady = true;
        const core = rec(persist.data);
        if (core.error === "forbidden" || core.error === "unauthorized") {
          persistenceStatus = "core_not_ready";
        } else if (core.found === false) {
          persistenceStatus = "core_not_ready";
        } else {
          attemptId = typeof core.attempt_id === "string" ? core.attempt_id : null;
          attemptRecorded = attemptId !== null;
          const corePassed = core.passed === true;
          const coreScore = typeof core.score_pct === "number" ? core.score_pct : null;
          if (coreScore !== null && Math.round(coreScore) !== Math.round(scored.scorePct)) {
            persistenceStatus = "core_score_mismatch";
          } else {
            persistenceStatus = "persisted";
          }
          certificationPersisted =
            persistenceStatus === "persisted" &&
            scored.passed &&
            corePassed &&
            core.certification_status === "passed";
        }
      } else {
        persistenceStatus = "core_not_ready";
      }
    }

    if (certificationPersisted) {
      try {
        await preparePublicSellerSalesJourney({ supabase, authUserId: user.id });
      } catch {
        // Certification persist already succeeded. Journey ensure stays fail-closed.
      }
    }

    // 4) Certificate meta only after a Core-confirmed pass on a live certification track.
    let certificate: ReturnType<typeof buildCertificateMeta> | null = null;
    let certificateEmail: string | undefined;
    if (certificationPersisted) {
      try {
        const overview = await callCspRpc(supabase, "csp_get_partner_overview");
        const parsed = overview.ready ? parsePartnerOverview(overview.data) : null;
        const displayName = await resolveCertificateRecipientForUser({
          supabase,
          user,
          partnerDisplayName: parsed?.displayName ?? null,
        });
        const locale =
          typeof body.locale === "string" && (LOCALES as readonly string[]).includes(body.locale)
            ? body.locale
            : DEFAULT_LOCALE;
        const certificateSubjectId = parsed?.partnerId ?? user.id;
        if (displayName && certificateSubjectId) {
          const issuer = resolveCertificateIssuer({ productKey: product.productId });
          if (issuer) {
            certificate = buildCertificateMeta(
              {
                fullName: displayName,
                passedAt: new Date(),
                locale,
                productId: product.productId,
                certificateId: deriveCspCertificateId(certificateSubjectId, product.productId),
              },
              {
                company: issuer,
                issuerKind: issuer.kind,
                logoAssetName: issuer.logoAssetName,
              },
            );
          }
        }
        if (user.email && parsed?.partnerId) {
          certificateEmail = (
            await deliverCspOnboardingEmailThrottled({
              kind: "certificate_awarded",
              to: user.email,
              locale,
              vars: { name: displayName, emailVerified: Boolean(user.email_confirmed_at) },
              idempotencyKey: `csp-certificate_awarded-${parsed.partnerId}-${product.productId}`,
            })
          ).outcome;
        }
      } catch {
        certificate = null;
      }
    }

    // Formal submission ends the exam attempt — restore Kompis for this candidate.
    await clearExamKompisLock(supabase, "submitted");

    return NextResponse.json({
      course_key: product.config.courseKey,
      product_key: product.productId,
      mode: examMode,
        variantId: expectedVariantId,
      attemptIndex,
      scored,
      passed: scored.passed,
      scorePct: scored.scorePct,
      correct: scored.correct,
      total: scored.total,
      pass_score_pct: publishedPassScore,
      certification_live: product.config.certificationLive,
      issues_certificate: certificationPersisted,
      policy_note: product.config.policyNote,
      feedback: {
        outcome: scored.passed ? "passed" : "not_passed",
        correct: scored.correct,
        total: scored.total,
        lessons_to_review: lessonsToReview,
      },
      answer_source: "academy_local",
      backend_ready: backendReady,
      persistence_status: persistenceStatus,
      attempt_recorded: attemptRecorded,
      certification_persisted: certificationPersisted,
      certificate,
      ...(certificateEmail ? { certificate_email: certificateEmail } : {}),
      kompis_help: { allowed: true, reason: null },
      exam_kompis_lock: { active: false },
    });
  } catch {
    return NextResponse.json({ error: "exam_submit_failed" }, { status: 500 });
  }
}
