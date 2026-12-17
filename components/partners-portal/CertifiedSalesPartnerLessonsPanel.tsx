"use client";

import { useEffect, useMemo, useState } from "react";
import {
  buildAcademyProductPresentation,
  fillAcademyTemplate,
  pickLocale,
  type CspAcademyProductId,
} from "@/lib/certified-sales-partner/academy";
import { InteractiveLearningShell } from "@/components/partners-portal/academy/InteractiveLearningShell";

export type CspLessonsLabels = {
  title: string;
  intro: string;
  eyebrow: string;
  heroTitle: string;
  heroBody: string;
  /** Template with {viewed} and {total} — completion after explicit mark. */
  chapterProgress: string;
  /** Template with {number}. */
  lessonNumber: string;
  continueLesson: string;
  previousLesson: string;
  markComplete: string;
  completedStatus: string;
  readingStatus: string;
  startExamCta: string;
  startPracticeCta: string;
  plannedCatalogNote: string;
  /** Shown while certification exam is active — chapter titles only, no lesson body. */
  examLockNote: string;
  viewedStatus: string;
  outlineToggle: string;
  stepProgress: string;
  keyTakeaway: string;
  examReadyTitle: string;
  examReadyBody: string;
  backToAcademy: string;
  issuerAcademy: string;
  lessonMode: string;
};

function completionStorageKey(productId: string): string {
  return `aipify.csp.academy.lessonComplete.${productId}`;
}

function readCompleted(productId: string): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(completionStorageKey(productId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as Record<string, boolean>;
  } catch {
    return {};
  }
}

function writeCompleted(productId: string, value: Record<string, boolean>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(completionStorageKey(productId), JSON.stringify(value));
  } catch {
    // Storage may be unavailable — progress stays in-session only.
  }
}

/** Product-scoped Academy lessons with focused interactive steps (V5). */
export function CertifiedSalesPartnerLessonsPanel({
  labels,
  locale,
  productId = "kompis_web",
  onStartExam,
  onStartPractice,
  examLocked = false,
  hideHero = false,
}: {
  labels: CspLessonsLabels;
  locale: string;
  productId?: CspAcademyProductId;
  onStartExam?: () => void;
  onStartPractice?: () => void;
  /** When true, hide lesson body/explanations so the exam cannot be used as an open book. */
  examLocked?: boolean;
  /** Hero is rendered by the training shell when true. */
  hideHero?: boolean;
}) {
  const presentation = useMemo(
    () => buildAcademyProductPresentation(productId, locale),
    [locale, productId],
  );
  const lessons = useMemo(
    () => presentation.lessons.slice().sort((a, b) => a.order - b.order),
    [presentation.lessons],
  );
  const copyValues = useMemo(
    () => ({
      product: presentation.productName,
      total: presentation.questionsPerAttempt,
      passCorrect: presentation.passCorrect,
      pass: presentation.passScorePct,
      chapters: lessons.length,
    }),
    [lessons.length, presentation],
  );

  const [activeId, setActiveId] = useState(lessons[0]?.id ?? "");
  const [completed, setCompleted] = useState<Record<string, boolean>>({});
  const [stepIndex, setStepIndex] = useState(0);
  const [outlineOpen, setOutlineOpen] = useState(false);

  useEffect(() => {
    const first = lessons[0]?.id ?? "";
    setActiveId(first);
    setStepIndex(0);
    setCompleted(readCompleted(productId));
  }, [productId, lessons]);

  const activeIndex = Math.max(
    0,
    lessons.findIndex((lesson) => lesson.id === activeId),
  );
  const active = lessons[activeIndex] ?? lessons[0];
  const steps = active?.body ?? [];
  const completedCount = lessons.filter((lesson) => completed[lesson.id]).length;
  const allComplete = lessons.length > 0 && completedCount === lessons.length;

  function openLesson(id: string) {
    setActiveId(id);
    setStepIndex(0);
    setOutlineOpen(false);
  }

  function markComplete() {
    if (!active || examLocked) return;
    setCompleted((prev) => {
      const next = { ...prev, [active.id]: true };
      writeCompleted(productId, next);
      return next;
    });
  }

  function continueNext() {
    if (stepIndex < steps.length - 1) {
      setStepIndex((i) => i + 1);
      return;
    }
    if (!completed[active?.id ?? ""]) markComplete();
    const next = lessons[activeIndex + 1];
    if (next) openLesson(next.id);
  }

  if (examLocked) {
    return (
      <section
        className="overflow-hidden rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] shadow-sm"
        aria-labelledby="csp-lessons-title"
      >
        <h2 id="csp-lessons-title" className="sr-only">
          {fillAcademyTemplate(labels.title, copyValues)}
        </h2>
        <div className="p-6">
          <p
            className="rounded-xl border border-[#E2E7F0] bg-[#EEF4FF] px-3 py-2 text-sm text-[#245CC5]"
            role="status"
          >
            {labels.examLockNote}
          </p>
          <ol className="mt-4 space-y-2">
            {lessons.map((lesson) => (
              <li key={lesson.id} className="text-sm font-medium text-[color:var(--aipify-text-primary)]">
                {fillAcademyTemplate(labels.lessonNumber, { number: lesson.order })}
                {": "}
                {pickLocale(lesson.title, locale)}
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  const currentStep = steps[stepIndex];
  const isLastLesson = activeIndex >= lessons.length - 1;
  const isLastStep = stepIndex >= steps.length - 1;

  return (
    <div className="space-y-4">
      {!hideHero ? (
        <div className="rounded-2xl border border-[color:var(--aipify-border)] bg-[#F1EAFF] px-6 py-5 sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#7938ED]">
            {fillAcademyTemplate(labels.eyebrow, copyValues)}
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[color:var(--aipify-text-primary)]">
            {fillAcademyTemplate(labels.heroTitle, copyValues)}
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[color:var(--aipify-text-secondary)]">
            {fillAcademyTemplate(labels.heroBody, copyValues)}
          </p>
        </div>
      ) : null}

      <InteractiveLearningShell
        backLabel={labels.backToAcademy}
        issuerLabel={labels.issuerAcademy}
        title={active ? pickLocale(active.title, locale) : fillAcademyTemplate(labels.title, copyValues)}
        modeLabel={labels.lessonMode}
        progressLabel={fillAcademyTemplate(labels.chapterProgress, {
          viewed: completedCount,
          total: lessons.length,
        })}
        progressCurrent={completedCount}
        progressTotal={lessons.length || 1}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                if (stepIndex > 0) {
                  setStepIndex((i) => i - 1);
                  return;
                }
                const prev = lessons[activeIndex - 1];
                if (prev) {
                  openLesson(prev.id);
                  setStepIndex(Math.max(0, (prev.body?.length ?? 1) - 1));
                }
              }}
              disabled={activeIndex === 0 && stepIndex === 0}
              className="inline-flex min-h-11 rounded-xl border border-[color:var(--aipify-border-strong)] bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {labels.previousLesson}
            </button>
            <div className="flex flex-wrap gap-2">
              {!completed[active?.id ?? ""] ? (
                <button
                  type="button"
                  onClick={markComplete}
                  className="inline-flex min-h-11 rounded-xl border border-[#C4B5FD] bg-white px-4 py-2 text-sm font-semibold text-[#7938ED]"
                >
                  {labels.markComplete}
                </button>
              ) : null}
              {isLastLesson && isLastStep ? (
                <>
                  {onStartPractice ? (
                    <button
                      type="button"
                      onClick={onStartPractice}
                      className="inline-flex min-h-11 rounded-xl border border-[#C4B5FD] bg-white px-4 py-2 text-sm font-semibold text-[#7938ED]"
                    >
                      {labels.startPracticeCta}
                    </button>
                  ) : null}
                  {onStartExam ? (
                    <button
                      type="button"
                      onClick={onStartExam}
                      className="inline-flex min-h-11 rounded-xl bg-[#7938ED] px-4 py-2 text-sm font-semibold text-white"
                    >
                      {labels.startExamCta}
                    </button>
                  ) : null}
                </>
              ) : (
                <button
                  type="button"
                  onClick={continueNext}
                  className="inline-flex min-h-11 rounded-xl bg-[#7938ED] px-4 py-2 text-sm font-semibold text-white"
                >
                  {labels.continueLesson}
                </button>
              )}
            </div>
          </>
        }
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setOutlineOpen((open) => !open)}
            className="text-sm font-semibold text-[#7938ED]"
            aria-expanded={outlineOpen}
          >
            {labels.outlineToggle}
          </button>
          <p className="text-xs font-medium text-[color:var(--aipify-text-secondary)]">
            {fillAcademyTemplate(labels.stepProgress, {
              current: stepIndex + 1,
              total: Math.max(steps.length, 1),
            })}
          </p>
        </div>

        {outlineOpen ? (
          <nav aria-label={fillAcademyTemplate(labels.title, copyValues)} className="mb-5">
            <ol className="grid gap-2 sm:grid-cols-2">
              {lessons.map((lesson) => {
                const selected = lesson.id === activeId;
                const done = Boolean(completed[lesson.id]);
                return (
                  <li key={lesson.id}>
                    <button
                      type="button"
                      onClick={() => openLesson(lesson.id)}
                      className={`w-full rounded-xl border px-3 py-2 text-left text-sm ${
                        selected
                          ? "border-[#7938ED] bg-[#F1EAFF] font-semibold text-[color:var(--aipify-text-primary)]"
                          : "border-[color:var(--aipify-border)] bg-white"
                      }`}
                    >
                      <span className="block text-[10px] uppercase tracking-wide text-[#5538D3]">
                        {fillAcademyTemplate(labels.lessonNumber, { number: lesson.order })}
                        {" · "}
                        {done ? labels.completedStatus : labels.readingStatus}
                      </span>
                      <span className="mt-0.5 block leading-snug">{pickLocale(lesson.title, locale)}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        ) : null}

        {active && currentStep ? (
          <article className="space-y-4">
            <p className="text-sm leading-relaxed text-[color:var(--aipify-text-secondary)]">
              {pickLocale(currentStep, locale)}
            </p>
            {isLastStep ? (
              <p className="rounded-xl border border-[#D8D0F5] bg-[#F8F6FF] px-3 py-2 text-sm text-[#5538D3]">
                <span className="font-semibold">{labels.keyTakeaway}: </span>
                {pickLocale(currentStep, locale)}
              </p>
            ) : null}
            {active.containsPlannedCatalogFacts ? (
              <p className="rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-canvas)] p-3 text-xs">
                {labels.plannedCatalogNote}
              </p>
            ) : null}
          </article>
        ) : null}

        {allComplete ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4" role="status">
            <h3 className="text-sm font-semibold text-emerald-950">{labels.examReadyTitle}</h3>
            <p className="mt-1 text-sm text-emerald-900/90">{labels.examReadyBody}</p>
          </div>
        ) : null}

        <p className="mt-6 text-xs text-[color:var(--aipify-text-secondary)]">
          {fillAcademyTemplate(labels.intro, copyValues)}
        </p>
      </InteractiveLearningShell>
    </div>
  );
}
