"use client";

import { AipifyLoader } from "@/components/ui/aipify-loader";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { LearnerCatalog, LearnerCourse } from "@/lib/aipify/academy";
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";
import { AcademyModuleContentView } from "@/components/app/academy/AcademyModuleContentView";
import { formatLedgerPercent, ledgerNumericText } from "@/lib/sales-partner-commercial-product/ledger-numeric-display";

type Props = {
  courseId: string;
  labels: Record<string, string>;
  locale?: string;
  catalogHref?: string;
};

function lessonStorageKey(courseId: string): string {
  return `aipify.academy.lesson.${courseId}`;
}

export function AcademyCoursePlayerPanel({
  courseId,
  labels,
  locale = "en",
  catalogHref = "/app/academy?tab=catalog",
}: Props) {
  const router = useRouter();
  const [course, setCourse] = useState<LearnerCourse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [lessonIndex, setLessonIndex] = useState(0);
  const [navOpen, setNavOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetch("/api/aipify/academy/learner-catalog", {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (res.status === 401) {
      window.location.href = `/login?next=${encodeURIComponent(`/app/academy/courses/${courseId}`)}`;
      return;
    }
    if (!res.ok) {
      setError(labels.loadError);
      setLoading(false);
      return;
    }
    const catalog = (await res.json()) as LearnerCatalog;
    const found = catalog.courses.find((item) => item.id === courseId) ?? null;
    if (!found) {
      setCourse(null);
      setError(labels.courseUnavailable);
      setLoading(false);
      return;
    }
    setCourse(found);
    setLoading(false);
    if (!found.progress) {
      const enrollRes = await fetch(`/api/aipify/academy/courses/${found.id}/enroll`, { method: "POST" });
      const body = (await enrollRes.json().catch(() => null)) as { status?: string; error?: string } | null;
      if (!enrollRes.ok || body?.error || !body?.status) {
        setError(labels.enrollFailed);
        return;
      }
      const refreshed = await fetch("/api/aipify/academy/learner-catalog", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (refreshed.ok) {
        const nextCatalog = (await refreshed.json()) as LearnerCatalog;
        const nextCourse = nextCatalog.courses.find((item) => item.id === courseId) ?? found;
        setCourse(nextCourse);
        const firstLesson = [...(nextCourse.modules ?? [])].sort((a, b) => a.module_order - b.module_order)[0];
        if (firstLesson) {
          void fetch(`/api/aipify/academy/courses/${nextCourse.id}/progress`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ module_id: firstLesson.id }),
          });
        }
      }
    }
  }, [courseId, labels.courseUnavailable, labels.enrollFailed, labels.loadError]);

  useEffect(() => {
    void load();
  }, [load]);

  const lessons = useMemo(() => {
    const modules = [...(course?.modules ?? [])].sort((a, b) => a.module_order - b.module_order);
    if (modules.length > 0) return modules;
    if (!course) return [];
    return [
      {
        id: `${course.id}-overview`,
        title: course.title,
        module_order: 1,
        content: { body: course.description },
      },
    ];
  }, [course]);

  useEffect(() => {
    if (!course) return;
    const persistedOrder = course.progress?.last_module_order;
    if (typeof persistedOrder === "number" && persistedOrder > 0) {
      const persistedIndex = lessons.findIndex((lesson) => lesson.module_order === persistedOrder);
      if (persistedIndex >= 0) {
        setLessonIndex(persistedIndex);
        return;
      }
    }
    const stored = window.sessionStorage.getItem(lessonStorageKey(course.id));
    const parsed = stored ? Number(stored) : 0;
    if (Number.isFinite(parsed) && parsed >= 0) {
      setLessonIndex(Math.min(parsed, Math.max(lessons.length - 1, 0)));
    }
  }, [course, lessons]);

  const persistLesson = (index: number) => {
    setLessonIndex(index);
    window.sessionStorage.setItem(lessonStorageKey(courseId), String(index));
    const lesson = lessons[index];
    if (!course?.progress || !lesson || lesson.id.endsWith("-overview")) return;
    void fetch(`/api/aipify/academy/courses/${course.id}/progress`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ module_id: lesson.id }),
    }).then(async (res) => {
      if (res.status === 503) return;
      if (!res.ok) {
        setError(labels.progressSaveFailed ?? labels.completeFailed);
      }
    });
  };

  const startOrContinue = async () => {
    if (!course) return;
    setActing(true);
    setError(null);
    try {
      if (!course.progress) {
        const res = await fetch(`/api/aipify/academy/courses/${course.id}/enroll`, { method: "POST" });
        const body = (await res.json().catch(() => null)) as { status?: string; error?: string } | null;
        if (!res.ok || body?.error || !body?.status) {
          setError(labels.enrollFailed);
          return;
        }
        setMessage(labels.enrollSuccess);
        await load();
      }
      persistLesson(course.progress ? lessonIndex : 0);
    } finally {
      setActing(false);
    }
  };

  const completeCourse = async () => {
    if (!course) return;
    setActing(true);
    setError(null);
    try {
      const res = await fetch(`/api/aipify/academy/courses/${course.id}/complete`, { method: "POST" });
      const body = (await res.json().catch(() => null)) as { status?: string; error?: string } | null;
      if (!res.ok || body?.error || body?.status !== "completed") {
        setError(labels.completeFailed);
        return;
      }
      setMessage(labels.completeSuccess);
      await load();
    } finally {
      setActing(false);
    }
  };

  if (loading) return <AipifyLoader accessibilityLabel={labels.loading} centered />;

  if (error || !course) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6">
        <p className="text-sm text-gray-800">{error ?? labels.courseUnavailable}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={() => void load()} className="rounded-lg bg-[#7C3AED] px-4 py-2 text-sm text-white">
            {labels.retry}
          </button>
          <Link href={catalogHref} className="rounded-lg border border-gray-200 px-4 py-2 text-sm">
            {labels.backToCatalog}
          </Link>
        </div>
      </div>
    );
  }

  const completed = course.progress?.status === "completed";
  const currentLesson = lessons[lessonIndex] ?? lessons[0];
  const lastLesson = lessonIndex >= lessons.length - 1;
  const progressPct =
    course.progress?.progress_pct ??
    (lessons.length > 0 ? Math.round(((lessonIndex + (completed ? 1 : 0)) / lessons.length) * 100) : 0);
  const progressLabel = ledgerNumericText(
    formatLedgerPercent(progressPct, locale),
    labels.contentUnavailable ?? "",
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={catalogHref} className="text-sm font-medium text-[#7C3AED]">
          {labels.backToCatalog}
        </Link>
        <p className="text-xs text-gray-500">
          {course.issuer_name ?? labels.issuerAipify}
          {course.category_title ? ` · ${course.category_title}` : ""}
          {` · ${progressLabel}`}
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,28%)_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <button
            type="button"
            className="mb-3 text-sm font-medium text-gray-900 lg:hidden"
            onClick={() => setNavOpen((open) => !open)}
          >
            {navOpen ? labels.closeLessonNav : labels.lessonNav}
          </button>
          <nav className={`${navOpen ? "block" : "hidden"} lg:block`} aria-label={labels.lessonNav}>
            <ol className="space-y-1">
              {lessons.map((lesson, index) => (
                <li key={lesson.id}>
                  <button
                    type="button"
                    onClick={() => persistLesson(index)}
                    className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                      index === lessonIndex
                        ? "border-2 border-[#16A34A] bg-white font-medium"
                        : "border border-transparent text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {lesson.module_order}. {lesson.title}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </aside>
        <article className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-semibold text-gray-900">{course.title}</h1>
          <h2 className="mt-4 text-lg font-medium text-gray-900">{currentLesson?.title}</h2>
          <AcademyModuleContentView
            content={currentLesson && "content" in currentLesson ? currentLesson.content : { body: course.description }}
            emptyLabel={labels.contentUnavailable}
            transcriptLabel={labels.lessonTranscript}
            filesLabel={labels.lessonFiles}
            linksLabel={labels.lessonLinks}
          />
          {message ? <p className="mt-4 text-sm text-emerald-800">{message}</p> : null}
          {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
          <div className="mt-6 flex flex-wrap gap-2">
            {!course.progress ? (
              <button
                type="button"
                disabled={acting}
                onClick={() => void startOrContinue()}
                className="rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {labels.startCourse}
              </button>
            ) : !completed ? (
              <p className="self-center text-sm text-gray-700">{labels.continueCourse ?? labels.startCourse}</p>
            ) : null}
            {course.progress && lessonIndex > 0 ? (
              <button
                type="button"
                onClick={() => persistLesson(lessonIndex - 1)}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm"
              >
                {labels.previousLesson}
              </button>
            ) : null}
            {course.progress && !lastLesson ? (
              <button
                type="button"
                onClick={() => persistLesson(lessonIndex + 1)}
                className="rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white"
              >
                {labels.completeAndContinue}
              </button>
            ) : null}
            {course.progress && lastLesson && !completed && course.certification_required !== true ? (
              <button
                type="button"
                disabled={acting}
                onClick={() => void completeCourse()}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {labels.completeCourse}
              </button>
            ) : null}
            {completed ? <p className="text-sm font-medium text-emerald-800">{labels.statusCompleted}</p> : null}
            <button
              type="button"
              onClick={() => dispatchOpenKompis(labels.kompisPrompt)}
              className="rounded-lg border border-gray-200 px-4 py-2 text-sm"
            >
              {labels.askKompis}
            </button>
            <button
              type="button"
              onClick={() => router.push("/app/academy?tab=mine")}
              className="rounded-lg border border-gray-200 px-4 py-2 text-sm"
            >
              {labels.tabMine}
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}
