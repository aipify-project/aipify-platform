"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Circle } from "lucide-react";
import {
  buildAcademyProductPresentation,
  fillAcademyTemplate,
  pickLocale,
  type CspAcademyLesson,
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
  /** Primary next action — marks chapter complete when leaving last step. */
  continueAndComplete: string;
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
  const [coreLessons, setCoreLessons] = useState<CspAcademyLesson[] | null>(null);
  const lessons = useMemo(() => {
    const source = coreLessons && coreLessons.length > 0 ? coreLessons : presentation.lessons;
    return source.slice().sort((a, b) => a.order - b.order);
  }, [coreLessons, presentation.lessons]);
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
  /** Mobile outline collapses; desktop chapter rail stays visible. */
  const [outlineOpen, setOutlineOpen] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setCoreLessons(null);
    void fetch(`/api/certified-sales-partner/academy/lessons?product_key=${encodeURIComponent(productId)}`, {
      credentials: "same-origin",
    })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as { lessons?: CspAcademyLesson[] };
      })
      .then((payload) => {
        if (cancelled) return;
        if (Array.isArray(payload?.lessons) && payload.lessons.length > 0) {
          setCoreLessons(payload.lessons);
        }
      })
      .catch(() => {
        // Issued lesson files remain until Core Studio modules are linked.
      });
    return () => {
      cancelled = true;
    };
  }, [productId]);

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
  }

  function markComplete() {
    if (!active || examLocked) return;
    const lessonId = active.id;
    setCompleted((prev) => {
      const next = { ...prev, [lessonId]: true };
      writeCompleted(productId, next);
      return next;
    });
    void fetch("/api/certified-sales-partner/academy/progress", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ product_key: productId, lesson_id: lessonId }),
    }).catch(() => {
      // Local completion remains until Core Studio modules are linked.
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

      <div className="grid gap-4 lg:grid-cols-[minmax(12rem,28%)_minmax(0,1fr)] lg:items-start">
        <div className="lg:sticky lg:top-4">
          <button
            type="button"
            onClick={() => setOutlineOpen((open) => !open)}
            className="mb-2 text-sm font-semibold text-[#7938ED] lg:hidden"
            aria-expanded={outlineOpen}
          >
            {labels.outlineToggle}
          </button>
          <nav
            aria-label={fillAcademyTemplate(labels.title, copyValues)}
            className={`${outlineOpen ? "block" : "hidden"} rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-sm lg:block`}
          >
            <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              {fillAcademyTemplate(labels.chapterProgress, {
                viewed: completedCount,
                total: lessons.length,
              })}
            </p>
            <ol className="space-y-1.5">
              {lessons.map((lesson) => {
                const selected = lesson.id === activeId;
                const done = Boolean(completed[lesson.id]);
                const statusLabel = done
                  ? labels.completedStatus
                  : selected
                    ? labels.readingStatus
                    : labels.viewedStatus;
                const StatusIcon = done ? CheckCircle2 : selected ? BookOpen : Circle;
                return (
                  <li key={lesson.id}>
                    <button
                      type="button"
                      onClick={() => openLesson(lesson.id)}
                      className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--aipify-focus-ring)] ${
                        selected
                          ? "bg-[#7938ED] font-semibold text-white"
                          : "bg-[#F8F6FF] text-[#1F2937] hover:bg-[#F0E9FC]"
                      }`}
                    >
                      <StatusIcon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${selected ? "text-white" : done ? "text-[#15803D]" : "text-[#64748B]"}`}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-[10px] font-semibold uppercase tracking-wide ${
                            selected ? "text-white/80" : "text-[#5538D3]"
                          }`}
                        >
                          {fillAcademyTemplate(labels.lessonNumber, { number: lesson.order })}
                          {" · "}
                          {statusLabel}
                        </span>
                        <span className="mt-0.5 block leading-snug">{pickLocale(lesson.title, locale)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        </div>

        <InteractiveLearningShell
          issuerLabel={labels.issuerAcademy}
          title={active ? pickLocale(active.title, locale) : fillAcademyTemplate(labels.title, copyValues)}
          modeLabel={labels.lessonMode}
          progressLabel={fillAcademyTemplate(labels.stepProgress, {
            current: stepIndex + 1,
            total: Math.max(steps.length, 1),
          })}
          progressCurrent={stepIndex + 1}
          progressTotal={Math.max(steps.length, 1)}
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
                    {labels.continueAndComplete}
                  </button>
                )}
              </div>
            </>
          }
        >
          {active && currentStep ? (
            <article className="mx-auto max-w-3xl space-y-4">
              <p className="text-base leading-relaxed text-[#1F2937]">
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
              {allComplete ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4" role="status">
                  <h3 className="text-sm font-semibold text-emerald-950">{labels.examReadyTitle}</h3>
                  <p className="mt-1 text-sm text-emerald-900/90">{labels.examReadyBody}</p>
                </div>
              ) : null}
            </article>
          ) : null}
        </InteractiveLearningShell>
      </div>
    </div>
  );
}
