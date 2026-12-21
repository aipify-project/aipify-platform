"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  buildAcademyProductPresentation,
  fillAcademyTemplate,
  isPracticeExamPersistence,
  isRecordedExamAttempt,
  isAcademyProductTab,
  lessonsForAcademyProduct,
  pickLocale,
  type CspAcademyProductId,
  type CspPublicExamQuestion,
} from "@/lib/certified-sales-partner/academy";
import {
  formatExamPassedAtDisplay,
  formatExamScoreDisplay,
} from "@/lib/certified-sales-partner/academy/exam-result-display";
import { InteractiveAnswerCards } from "@/components/partners-portal/academy/InteractiveAnswerCards";
import { InteractiveLearningShell } from "@/components/partners-portal/academy/InteractiveLearningShell";

/**
 * Client-safe imports only: this panel never touches the answer key. Questions arrive from the
 * start route without answers and scoring happens on the server.
 */

export type CspExamPhase = "idle" | "starting" | "in_progress" | "submitting" | "result";

export type CspExamLabels = {
  /** Template with {product}. */
  title: string;
  /** Template with {product}, {total}, {passCorrect}, {pass}. */
  intro: string;
  start: string;
  starting: string;
  kompisBlocked: string;
  officialMode: string;
  practiceMode: string;
  /** Interactive knowledge test mode label (practice). */
  interactiveKnowledgeTest: string;
  practiceModeBadge: string;
  confirmAnswer: string;
  confirmingAnswer: string;
  nextQuestion: string;
  seeResult: string;
  practiceResultTitle: string;
  /** Template with {correct}, {total}, {score}. */
  practiceResultScore: string;
  practiceResultBody: string;
  reviewPractice: string;
  retryPractice: string;
  returnToCourse: string;
  explanationLabel: string;
  correctFeedback: string;
  incorrectFeedback: string;
  backToAcademy: string;
  issuerAcademy: string;
  startCertification: string;
  /** Template with {current} and {total}. */
  progress: string;
  /** Template with {count} and {total}. */
  answered: string;
  previous: string;
  next: string;
  submit: string;
  submitting: string;
  submitDisabledHint: string;
  questionRegion: string;
  /** Template with {product}. */
  passedTitle: string;
  passedBody: string;
  failedTitle: string;
  /** Template with {passCorrect}, {total}, {pass}. */
  failedBody: string;
  passedBadge: string;
  failedBadge: string;
  /** Template with {correct}, {total} and {score}. */
  score: string;
  /** Template with {score} only — used when correct/total are not verified. */
  scorePercentOnly: string;
  /** Template with {pass}. */
  passMark: string;
  reviewLessons: string;
  retake: string;
  practiceNotice: string;
  attemptRecorded: string;
  certificationRecorded: string;
  downloadCertificate: string;
  failClosed: string;
  error: string;
};

type ExamResultPayload = {
  passed: boolean;
  scorePct: number | null;
  /** Verified count from a scored attempt — null when only percentage is known. */
  correct: number | null;
  total: number | null;
  pass_score_pct?: number;
  backend_ready?: boolean;
  certification_persisted?: boolean;
  persistence_status?: string;
  attempt_recorded?: boolean;
  feedback?: { lessons_to_review?: string[] };
};

type StartPayload = {
  course_key: string;
  variantId: string;
  attemptIndex: number;
  questions: CspPublicExamQuestion[];
  total: number;
  mode?: string;
  certification_live?: boolean;
  issues_certificate?: boolean;
  exam_kompis_lock?: { active?: boolean; expires_at?: number };
};

const fill = fillAcademyTemplate;

function CheckIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="m8 12.5 2.8 2.8L16 9.5" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3 2.5 20h19L12 3Z" />
      <path d="M12 10v4.5M12 17.5v.01" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3 4.5 6v5.5c0 4.4 3.1 8 7.5 9.5 4.4-1.5 7.5-5.1 7.5-9.5V6L12 3Z" />
      <path d="m9.5 12 1.8 1.8L14.8 10" />
    </svg>
  );
}

/**
 * One-question-at-a-time certification exam. Answers are retained while navigating, submission is
 * explicit, and the result never claims certification unless Core persisted it.
 */
export function CertifiedSalesPartnerExamPanel({
  labels,
  locale,
  productKey = "kompis_web",
  productName = null,
  autoStart = false,
  compact = false,
  onPhaseChange,
  alreadyPassed = false,
  passedScore = null,
  passedAt = null,
  requestedMode = "certification",
  onReturnToCourse,
}: {
  labels: CspExamLabels;
  locale: string;
  /** Academy product track — kompis_web, kompis_bedrift, or sales_partner. */
  productKey?: string;
  productName?: string | null;
  /** Start the first attempt as soon as the panel mounts (right-column exam workspace). */
  autoStart?: boolean;
  /** Slightly denser chrome for the desktop exam column. */
  compact?: boolean;
  onPhaseChange?: (phase: CspExamPhase) => void;
  /** Server-authoritative certification already passed for this product. */
  alreadyPassed?: boolean;
  passedScore?: number | null;
  passedAt?: string | null;
  /** Practice never issues certificates and keeps Buddy available. */
  requestedMode?: "practice" | "certification";
  onReturnToCourse?: () => void;
}) {
  const presentation = useMemo(() => {
    if (isAcademyProductTab(productKey)) {
      return buildAcademyProductPresentation(productKey, locale);
    }
    return {
      productId: "kompis_web" as CspAcademyProductId,
      productName: productName?.trim() || productKey,
      questionsPerAttempt: 0,
      passScorePct: Number.NaN,
      passCorrect: 0,
      certificationLive: true,
      practiceAllowed: true,
      lessons: [],
    };
  }, [locale, productKey, productName]);
  const copyValues = useMemo(
    () => ({
      product: presentation.productName,
      total: presentation.questionsPerAttempt,
      passCorrect: presentation.passCorrect,
      pass: presentation.passScorePct,
    }),
    [presentation],
  );
  const [phase, setPhase] = useState<CspExamPhase>(alreadyPassed ? "result" : "idle");
  const [exam, setExam] = useState<StartPayload | null>(null);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ExamResultPayload | null>(
    alreadyPassed
      ? {
          passed: true,
          // Prefer Core score; never invent 100% or fake correct/total counts.
          scorePct: typeof passedScore === "number" ? passedScore : null,
          correct: null,
          total: null,
          certification_persisted: true,
          attempt_recorded: true,
        }
      : null,
  );
  const [message, setMessage] = useState<string | null>(null);
  const [nextAttempt, setNextAttempt] = useState(0);
  const [pendingOption, setPendingOption] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<
    Record<string, { correct: boolean; correctOptionId: string; explanation: string }>
  >({});
  const [confirming, setConfirming] = useState(false);
  const [practiceScore, setPracticeScore] = useState({ correct: 0, total: 0 });

  useEffect(() => {
    onPhaseChange?.(phase);
  }, [phase, onPhaseChange]);

  const questions = exam?.questions ?? [];
  const total = questions.length;
  const answeredCount = useMemo(() => questions.filter((q) => answers[q.id]).length, [questions, answers]);
  const allAnswered = total > 0 && answeredCount === total;
  const isPracticeRun =
    requestedMode === "practice" ||
    exam?.mode === "practice" ||
    exam?.issues_certificate === false;

  const startExam = useCallback(
    async (attemptIndex: number) => {
      if (alreadyPassed && requestedMode !== "practice") return;
      setPhase("starting");
      setMessage(null);
      setResult(null);
      setRevealed({});
      setPendingOption(null);
      setPracticeScore({ correct: 0, total: 0 });
      try {
        const res = await fetch("/api/certified-sales-partner/academy/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            product_key: productKey,
            locale,
            attempt_index: attemptIndex,
            mode: requestedMode,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as Partial<StartPayload> & {
          backend_ready?: boolean;
          already_passed?: boolean;
          error?: string;
          exam_kompis_lock?: { active?: boolean; expires_at?: number };
        };
        if (res.status === 503 || data.backend_ready === false) {
          setMessage(labels.failClosed);
          setPhase("idle");
          return;
        }
        if (
          requestedMode !== "practice" &&
          (data.already_passed === true || data.error === "already_passed")
        ) {
          setResult({
            passed: true,
            scorePct: typeof passedScore === "number" ? passedScore : null,
            correct: null,
            total: null,
            certification_persisted: true,
            attempt_recorded: true,
          });
          setPhase("result");
          return;
        }
        if (!res.ok || !Array.isArray(data.questions) || data.questions.length === 0) {
          setMessage(labels.error);
          setPhase("idle");
          return;
        }
        setExam(data as StartPayload);
        setAnswers({});
        setCurrent(0);
        setNextAttempt(attemptIndex + 1);
        setPhase("in_progress");
        const lockActive = data.exam_kompis_lock?.active === true && data.mode !== "practice";
        if (lockActive) {
          try {
            const { dispatchExamKompisLockEvent } = await import(
              "@/lib/certified-sales-partner/academy/exam-kompis-lock-client"
            );
            dispatchExamKompisLockEvent({
              active: true,
              reason: "kompis_disabled_during_exam",
              product_key: productKey,
              course_key: typeof data.course_key === "string" ? data.course_key : undefined,
              expires_at:
                typeof data.exam_kompis_lock?.expires_at === "number"
                  ? data.exam_kompis_lock.expires_at
                  : undefined,
            });
          } catch {
            // Lock event is best-effort; server cookie is authoritative.
          }
        }
        try {
          const { trackAcademyStarted } = await import("@/lib/product-analytics/track");
          trackAcademyStarted(productKey);
        } catch {
          // Analytics must never block academy start.
        }
      } catch {
        setMessage(labels.error);
        setPhase("idle");
      }
    },
    [
      alreadyPassed,
      labels.error,
      labels.failClosed,
      locale,
      passedScore,
      productKey,
      requestedMode,
    ],
  );

  useEffect(() => {
    if (alreadyPassed) return;
    if (!autoStart) return;
    if (phase !== "idle" || exam) return;
    void startExam(0);
    // Mount-only auto start for the right-column workspace.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional one-shot
  }, [autoStart, alreadyPassed]);

  async function submitExam() {
    if (!exam || !allAnswered) return;
    if (isPracticeRun) {
      const correct = Object.values(revealed).filter((r) => r.correct).length;
      setPracticeScore({ correct, total });
      setResult({
        passed: false,
        scorePct: total > 0 ? Math.round((correct / total) * 100) : 0,
        correct,
        total,
        certification_persisted: false,
        persistence_status: "practice",
        attempt_recorded: false,
      });
      setPhase("result");
      return;
    }
    setPhase("submitting");
    setMessage(null);
    try {
      const res = await fetch("/api/certified-sales-partner/academy/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          course_key: exam.course_key,
          product_key: productKey,
          variant_id: exam.variantId,
          attempt_index: exam.attemptIndex,
          locale,
          answers: questions.map((q) => ({ questionId: q.id, selectedOptionId: answers[q.id] })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<ExamResultPayload>;
      if (!res.ok || typeof data.passed !== "boolean" || typeof data.scorePct !== "number") {
        setMessage(labels.error);
        setPhase("in_progress");
        return;
      }
      setResult(data as ExamResultPayload);
      setPhase("result");
      try {
        const { dispatchExamKompisLockEvent } = await import(
          "@/lib/certified-sales-partner/academy/exam-kompis-lock-client"
        );
        dispatchExamKompisLockEvent({ active: false, reason: null });
      } catch {
        // Unlock event is best-effort; submit clears the server cookie.
      }
      try {
        const { trackAcademyExamCompleted } = await import("@/lib/product-analytics/track");
        trackAcademyExamCompleted(data.passed === true, productKey);
      } catch {
        // Analytics must never block exam submit.
      }
    } catch {
      setMessage(labels.error);
      setPhase("in_progress");
    }
  }

  async function confirmPracticeAnswer() {
    const question = questions[current];
    if (!question || !pendingOption || confirming) return;
    if (revealed[question.id]) return;
    setConfirming(true);
    setMessage(null);
    try {
      const res = await fetch("/api/certified-sales-partner/academy/practice/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_key: productKey,
          question_id: question.id,
          selected_option_id: pendingOption,
          locale,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        correct?: boolean;
        correct_option_id?: string;
        explanation?: string;
        error?: string;
      };
      if (!res.ok || typeof data.correct !== "boolean" || !data.correct_option_id) {
        setMessage(labels.error);
        return;
      }
      setAnswers((prev) => ({ ...prev, [question.id]: pendingOption }));
      setRevealed((prev) => ({
        ...prev,
        [question.id]: {
          correct: data.correct === true,
          correctOptionId: data.correct_option_id!,
          explanation: typeof data.explanation === "string" ? data.explanation : "",
        },
      }));
    } catch {
      setMessage(labels.error);
    } finally {
      setConfirming(false);
    }
  }

  const question = questions[current];
  const productLessons = isAcademyProductTab(productKey)
    ? lessonsForAcademyProduct(productKey)
    : [];
  const lessonsToReview = (result?.feedback?.lessons_to_review ?? [])
    .map((id) => productLessons.find((lesson) => lesson.id === id))
    .filter((lesson): lesson is (typeof productLessons)[number] => Boolean(lesson));
  const examIsOfficial =
    !isPracticeRun &&
    (exam?.issues_certificate === true ||
      (exam?.certification_live === true && exam?.mode !== "practice") ||
      (exam == null && presentation.certificationLive));

  if (
    requestedMode !== "practice" &&
    (alreadyPassed || (result?.passed && result.certification_persisted !== false && !exam))
  ) {
    return (
      <section
        className={`rounded-2xl border border-teal-200 bg-teal-50/60 shadow-sm ${compact ? "p-5" : "p-6"}`}
        aria-labelledby="csp-exam-passed-title"
      >
        <div className="flex items-start gap-3 text-teal-900">
          <CheckIcon />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide">{labels.passedBadge}</p>
            <h2 id="csp-exam-passed-title" className="mt-1 text-lg font-semibold">
              {fill(labels.passedTitle, copyValues)}
            </h2>
            <p className="mt-2 text-sm">{labels.passedBody}</p>
            {(() => {
              const scoreLine = formatExamScoreDisplay({
                scorePct: result?.scorePct ?? passedScore,
                correct: result?.correct,
                total: result?.total,
                scoreWithCounts: labels.score,
                scorePercentOnly: labels.scorePercentOnly,
              });
              return scoreLine ? <p className="mt-2 text-sm font-medium">{scoreLine}</p> : null;
            })()}
            {passedAt ? (
              <p className="mt-1 text-xs text-teal-800/80">
                {formatExamPassedAtDisplay(passedAt, locale)}
              </p>
            ) : null}
            <a
              href={`/api/certified-sales-partner/academy/certificate?locale=${encodeURIComponent(locale)}&product_key=${encodeURIComponent(productKey)}`}
              className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#7C3AED] px-4 py-2 text-sm font-semibold text-white"
            >
              {labels.downloadCertificate}
            </a>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className={`rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] shadow-sm ${compact ? "p-5" : "p-6"}`}
      aria-labelledby="csp-exam-title"
    >
      <h2 id="csp-exam-title" className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
        {fill(labels.title, copyValues)}
      </h2>
      <p className="mt-2 inline-flex rounded-full border border-[#D8D0F5] bg-[#F6F8FC] px-3 py-1 text-xs font-semibold text-[#5538D3]">
        {examIsOfficial ? labels.officialMode : labels.practiceMode}
      </p>

      <p
        className="mt-3 flex items-start gap-2 rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-canvas)] p-3 text-sm text-[color:var(--aipify-text-secondary)]"
        role="status"
      >
        <span className="mt-0.5 text-[color:var(--aipify-accent)]">
          <ShieldIcon />
        </span>
        <span>{labels.kompisBlocked}</span>
      </p>

      {(phase === "idle" || phase === "starting") && !autoStart ? (
        <div className="mt-4 space-y-4">
          <p className="max-w-2xl text-sm text-[color:var(--aipify-text-secondary)]">
            {isPracticeRun
              ? labels.practiceResultBody
              : fill(labels.intro, copyValues)}
          </p>
          <button
            type="button"
            onClick={() => void startExam(nextAttempt)}
            disabled={phase === "starting"}
            className="inline-flex min-h-11 rounded-xl bg-[#7938ED] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6D28D9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--aipify-focus-ring)] disabled:opacity-60"
          >
            {phase === "starting"
              ? labels.starting
              : isPracticeRun
                ? labels.start
                : labels.startCertification}
          </button>
        </div>
      ) : null}

      {phase === "starting" && autoStart ? (
        <p className="mt-4 text-sm text-[color:var(--aipify-text-secondary)]">{labels.starting}</p>
      ) : null}

      {(phase === "in_progress" || phase === "submitting") && question ? (
        <div className="mt-5">
          <InteractiveLearningShell
            backLabel={labels.backToAcademy}
            issuerLabel={labels.issuerAcademy}
            title={fill(labels.title, copyValues)}
            modeLabel={
              isPracticeRun
                ? `${labels.interactiveKnowledgeTest} · ${labels.practiceModeBadge}`
                : labels.officialMode
            }
            progressLabel={fill(labels.progress, { current: current + 1, total })}
            progressCurrent={current + 1}
            progressTotal={total}
            footer={
              <>
                <button
                  type="button"
                  onClick={() => {
                    setCurrent((index) => Math.max(0, index - 1));
                    setPendingOption(answers[questions[Math.max(0, current - 1)]?.id] ?? null);
                  }}
                  disabled={current === 0 || phase === "submitting" || confirming}
                  className="inline-flex min-h-11 rounded-xl border border-[color:var(--aipify-border-strong)] bg-white px-4 py-2 text-sm font-semibold text-[color:var(--aipify-text-primary)] disabled:opacity-50"
                >
                  {labels.previous}
                </button>
                {isPracticeRun ? (
                  revealed[question.id] ? (
                    current < total - 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCurrent((index) => Math.min(total - 1, index + 1));
                          const nextQ = questions[Math.min(total - 1, current + 1)];
                          setPendingOption(nextQ ? (answers[nextQ.id] ?? null) : null);
                        }}
                        className="inline-flex min-h-11 rounded-xl bg-[#7938ED] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6D28D9]"
                      >
                        {labels.nextQuestion}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void submitExam()}
                        className="inline-flex min-h-11 rounded-xl bg-[#7938ED] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6D28D9]"
                      >
                        {labels.seeResult}
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => void confirmPracticeAnswer()}
                      disabled={!pendingOption || confirming}
                      className="inline-flex min-h-11 rounded-xl bg-[#7938ED] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
                    >
                      {confirming ? labels.confirmingAnswer : labels.confirmAnswer}
                    </button>
                  )
                ) : current < total - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrent((index) => Math.min(total - 1, index + 1))}
                    disabled={phase === "submitting" || !answers[question.id]}
                    className="inline-flex min-h-11 rounded-xl bg-[#7938ED] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
                  >
                    {labels.next}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void submitExam()}
                    disabled={!allAnswered || phase === "submitting"}
                    className="inline-flex min-h-11 rounded-xl bg-[#7938ED] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
                  >
                    {phase === "submitting" ? labels.submitting : labels.submit}
                  </button>
                )}
              </>
            }
          >
            <fieldset key={question.id} className="space-y-4" aria-label={labels.questionRegion}>
              <legend className="text-base font-semibold leading-snug text-[color:var(--aipify-text-primary)] sm:text-lg">
                {question.question}
              </legend>
              <InteractiveAnswerCards
                name={`csp-exam-${question.id}`}
                options={question.options}
                selectedId={
                  isPracticeRun
                    ? (pendingOption ?? answers[question.id] ?? null)
                    : (answers[question.id] ?? null)
                }
                correctOptionId={revealed[question.id]?.correctOptionId ?? null}
                revealed={isPracticeRun && Boolean(revealed[question.id])}
                disabled={
                  phase === "submitting" ||
                  confirming ||
                  (isPracticeRun && Boolean(revealed[question.id]))
                }
                onSelect={(optionId) => {
                  if (isPracticeRun) {
                    if (revealed[question.id]) return;
                    setPendingOption(optionId);
                    return;
                  }
                  setAnswers((prev) => ({ ...prev, [question.id]: optionId }));
                }}
              />
            </fieldset>

            {isPracticeRun && revealed[question.id] ? (
              <div
                className={`mt-5 rounded-2xl border p-4 text-sm ${
                  revealed[question.id].correct
                    ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                    : "border-rose-300 bg-rose-50 text-rose-950"
                }`}
                role="status"
                aria-live="polite"
              >
                <p className="font-semibold">
                  {revealed[question.id].correct
                    ? labels.correctFeedback
                    : labels.incorrectFeedback}
                </p>
                {revealed[question.id].explanation ? (
                  <p className="mt-2 leading-relaxed">
                    <span className="font-medium">{labels.explanationLabel}: </span>
                    {revealed[question.id].explanation}
                  </p>
                ) : null}
              </div>
            ) : null}

            {!isPracticeRun && current === total - 1 && !allAnswered ? (
              <p className="mt-4 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.submitDisabledHint}
              </p>
            ) : null}
          </InteractiveLearningShell>
        </div>
      ) : null}

      {phase === "result" && result ? (
        <div className="mt-5 space-y-4" aria-live="polite">
          {isPracticeRun || isPracticeExamPersistence(result.certification_persisted, result.persistence_status) ? (
            <div
              className="rounded-2xl border border-[#D8D0F5] bg-[#F8F6FF] p-5 text-[color:var(--aipify-text-primary)]"
              role="status"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-[#5538D3]">
                {labels.practiceModeBadge}
              </p>
              <h3 className="mt-1 text-lg font-semibold">{labels.practiceResultTitle}</h3>
              <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.practiceResultBody}
              </p>
              <p className="mt-3 text-sm font-medium">
                {fill(labels.practiceResultScore, {
                  correct: result.correct ?? practiceScore.correct,
                  total: result.total ?? practiceScore.total ?? total,
                  score: result.scorePct ?? 0,
                })}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void startExam(nextAttempt)}
                  className="inline-flex min-h-11 rounded-xl bg-[#7938ED] px-4 py-2 text-sm font-semibold text-white"
                >
                  {labels.retryPractice}
                </button>
                {onReturnToCourse ? (
                  <button
                    type="button"
                    onClick={onReturnToCourse}
                    className="inline-flex min-h-11 rounded-xl border border-[color:var(--aipify-border-strong)] bg-white px-4 py-2 text-sm font-semibold"
                  >
                    {labels.returnToCourse}
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <>
          <div
            className={`flex items-start gap-3 rounded-xl border p-4 ${
              result.passed
                ? "border-teal-300 bg-teal-50 text-teal-900"
                : "border-orange-300 bg-orange-50 text-orange-900"
            }`}
            role="status"
          >
            {result.passed ? <CheckIcon /> : <AlertIcon />}
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide">
                {result.passed ? labels.passedBadge : labels.failedBadge}
              </p>
              <h3 className="text-base font-semibold">
                {result.passed ? fill(labels.passedTitle, copyValues) : labels.failedTitle}
              </h3>
              <p className="text-sm">
                {result.passed
                  ? labels.passedBody
                  : fill(labels.failedBody, {
                      ...copyValues,
                      total: result.total ?? copyValues.total,
                      pass: result.pass_score_pct ?? copyValues.pass,
                    })}
              </p>
              <p className="text-sm font-medium">
                {formatExamScoreDisplay({
                  scorePct: result.scorePct,
                  correct: result.correct,
                  total: result.total,
                  scoreWithCounts: labels.score,
                  scorePercentOnly: labels.scorePercentOnly,
                }) ?? null}
                {typeof result.scorePct === "number" ? (
                  <>
                    {" · "}
                    {fill(labels.passMark, { pass: result.pass_score_pct ?? copyValues.pass })}
                  </>
                ) : null}
              </p>
            </div>
          </div>

          {result.certification_persisted ? (
            <div className="space-y-2">
              <p
                className="flex items-start gap-2 rounded-xl border border-teal-300 bg-teal-50 p-3 text-sm text-teal-900"
                role="status"
              >
                <CheckIcon />
                <span>{labels.certificationRecorded}</span>
              </p>
              <a
                href={`/api/certified-sales-partner/academy/certificate?locale=${encodeURIComponent(locale)}&product_key=${encodeURIComponent(productKey)}`}
                className="inline-flex rounded-xl border border-[color:var(--aipify-border-strong)] bg-[color:var(--aipify-surface)] px-4 py-2 text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
              >
                {labels.downloadCertificate}
              </a>
            </div>
          ) : isPracticeExamPersistence(result.certification_persisted, result.persistence_status) ? (
            <p
              className="flex items-start gap-2 rounded-xl border border-orange-300 bg-orange-50 p-3 text-sm text-orange-900"
              role="status"
            >
              <AlertIcon />
              <span>{labels.practiceNotice}</span>
            </p>
          ) : isRecordedExamAttempt(
              result.certification_persisted,
              result.persistence_status,
              result.attempt_recorded,
            ) ? (
            <p
              className="flex items-start gap-2 rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-canvas)] p-3 text-sm text-[color:var(--aipify-text-secondary)]"
              role="status"
            >
              <ShieldIcon />
              <span>{labels.attemptRecorded}</span>
            </p>
          ) : null}

          {!result.passed && lessonsToReview.length > 0 ? (
            <div className="text-sm text-[color:var(--aipify-text-secondary)]">
              <p className="font-semibold text-[color:var(--aipify-text-primary)]">{labels.reviewLessons}</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {lessonsToReview.map((lesson) => (
                  <li key={lesson.id}>{pickLocale(lesson.title, locale)}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {!result.passed ? (
            <button
              type="button"
              onClick={() => void startExam(nextAttempt)}
              className="inline-flex min-h-11 rounded-xl border border-[color:var(--aipify-border-strong)] bg-[color:var(--aipify-surface)] px-4 py-2 text-sm font-semibold text-[color:var(--aipify-text-primary)]"
            >
              {labels.retake}
            </button>
          ) : null}
            </>
          )}
        </div>
      ) : null}

      {message ? (
        <p
          className="mt-4 flex items-start gap-2 rounded-xl border border-orange-300 bg-orange-50 p-3 text-sm text-orange-900"
          role="alert"
        >
          <AlertIcon />
          <span>{message}</span>
        </p>
      ) : null}
    </section>
  );
}
