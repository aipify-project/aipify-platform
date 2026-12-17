"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  buildAcademyProductPresentation,
  fillAcademyTemplate,
  isPracticeExamPersistence,
  isRecordedExamAttempt,
  lessonsForAcademyProduct,
  pickLocale,
  type CspAcademyProductId,
  type CspPublicExamQuestion,
} from "@/lib/certified-sales-partner/academy";
import {
  formatExamPassedAtDisplay,
  formatExamScoreDisplay,
} from "@/lib/certified-sales-partner/academy/exam-result-display";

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
  autoStart = false,
  compact = false,
  onPhaseChange,
  alreadyPassed = false,
  passedScore = null,
  passedAt = null,
}: {
  labels: CspExamLabels;
  locale: string;
  /** Academy product track — kompis_web, kompis_bedrift, or sales_partner. */
  productKey?: CspAcademyProductId;
  /** Start the first attempt as soon as the panel mounts (right-column exam workspace). */
  autoStart?: boolean;
  /** Slightly denser chrome for the desktop exam column. */
  compact?: boolean;
  onPhaseChange?: (phase: CspExamPhase) => void;
  /** Server-authoritative certification already passed for this product. */
  alreadyPassed?: boolean;
  passedScore?: number | null;
  passedAt?: string | null;
}) {
  const presentation = useMemo(
    () => buildAcademyProductPresentation(productKey, locale),
    [locale, productKey],
  );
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

  useEffect(() => {
    onPhaseChange?.(phase);
  }, [phase, onPhaseChange]);

  const questions = exam?.questions ?? [];
  const total = questions.length;
  const answeredCount = useMemo(() => questions.filter((q) => answers[q.id]).length, [questions, answers]);
  const allAnswered = total > 0 && answeredCount === total;

  const startExam = useCallback(
    async (attemptIndex: number) => {
      if (alreadyPassed) return;
      setPhase("starting");
      setMessage(null);
      setResult(null);
      try {
        const res = await fetch("/api/certified-sales-partner/academy/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ product_key: productKey, locale, attempt_index: attemptIndex }),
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
        if (data.already_passed === true || data.error === "already_passed") {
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
    [alreadyPassed, labels.error, labels.failClosed, locale, passedScore, productKey],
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

  const question = questions[current];
  const productLessons = lessonsForAcademyProduct(productKey);
  const lessonsToReview = (result?.feedback?.lessons_to_review ?? [])
    .map((id) => productLessons.find((lesson) => lesson.id === id))
    .filter((lesson): lesson is (typeof productLessons)[number] => Boolean(lesson));
  const examIsOfficial =
    exam?.issues_certificate === true ||
    (exam?.certification_live === true && exam?.mode !== "practice") ||
    (exam == null && presentation.certificationLive);

  if (alreadyPassed || (result?.passed && result.certification_persisted !== false && !exam)) {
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
            {fill(labels.intro, copyValues)}
          </p>
          <button
            type="button"
            onClick={() => void startExam(nextAttempt)}
            disabled={phase === "starting"}
            className="inline-flex rounded-xl bg-[#7253EA] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5f42d1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--aipify-focus-ring)] disabled:opacity-60"
          >
            {phase === "starting" ? labels.starting : labels.start}
          </button>
        </div>
      ) : null}

      {phase === "starting" && autoStart ? (
        <p className="mt-4 text-sm text-[color:var(--aipify-text-secondary)]">{labels.starting}</p>
      ) : null}

      {(phase === "in_progress" || phase === "submitting") && question ? (
        <div className="mt-5 space-y-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="font-semibold text-[color:var(--aipify-text-primary)]">
                {fill(labels.progress, { current: current + 1, total })}
              </p>
              <p className="text-[color:var(--aipify-text-secondary)]">
                {fill(labels.answered, { count: answeredCount, total })}
              </p>
            </div>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-[color:var(--aipify-surface-muted)]"
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={total}
              aria-valuenow={current + 1}
              aria-label={fill(labels.progress, { current: current + 1, total })}
            >
              <div
                className="h-full rounded-full bg-[color:var(--aipify-companion-purple)] transition-all"
                style={{ width: `${((current + 1) / total) * 100}%` }}
              />
            </div>
          </div>

          <fieldset key={question.id} className="space-y-3" aria-label={labels.questionRegion}>
            <legend className="text-base font-semibold text-[color:var(--aipify-text-primary)]">
              {question.question}
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {question.options.map((option) => {
                const selected = answers[question.id] === option.id;
                return (
                  <label
                    key={option.id}
                    className={`flex min-h-[3.5rem] cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition-colors ${
                      selected
                        ? "border-[color:var(--aipify-companion-purple)] bg-[color:var(--aipify-accent-soft)] text-[color:var(--aipify-text-primary)]"
                        : "border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] text-[color:var(--aipify-text-primary)] hover:bg-[color:var(--aipify-surface-subtle)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`csp-exam-${question.id}`}
                      value={option.id}
                      checked={selected}
                      disabled={phase === "submitting"}
                      onChange={() => setAnswers((prev) => ({ ...prev, [question.id]: option.id }))}
                      className="mt-1 accent-[color:var(--aipify-companion-purple)]"
                    />
                    <span>{option.text}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setCurrent((index) => Math.max(0, index - 1))}
              disabled={current === 0 || phase === "submitting"}
              className="inline-flex rounded-xl border border-[color:var(--aipify-border-strong)] bg-[color:var(--aipify-surface)] px-4 py-2 text-sm font-semibold text-[color:var(--aipify-text-primary)] disabled:opacity-50"
            >
              {labels.previous}
            </button>
            {current < total - 1 ? (
              <button
                type="button"
                onClick={() => setCurrent((index) => Math.min(total - 1, index + 1))}
                disabled={phase === "submitting"}
                className="inline-flex rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white hover:bg-[color:var(--aipify-companion-purple-hover)] disabled:opacity-60"
              >
                {labels.next}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void submitExam()}
                disabled={!allAnswered || phase === "submitting"}
                className="inline-flex rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white hover:bg-[color:var(--aipify-companion-purple-hover)] disabled:opacity-60"
              >
                {phase === "submitting" ? labels.submitting : labels.submit}
              </button>
            )}
          </div>
          {current === total - 1 && !allAnswered ? (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.submitDisabledHint}</p>
          ) : null}
        </div>
      ) : null}

      {phase === "result" && result ? (
        <div className="mt-5 space-y-4" aria-live="polite">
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
                    {fill(labels.passMark, { pass: result.pass_score_pct ?? 80 })}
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
            // Practice only when Core could not confirm (unavailable / not ready / score mismatch).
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
            // Core recorded a real attempt (e.g. not passed) — never label as practice.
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
