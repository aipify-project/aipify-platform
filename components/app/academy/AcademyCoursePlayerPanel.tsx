"use client";

import { AipifyLoader } from "@/components/ui/aipify-loader";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { LearnerCatalog, LearnerCourse } from "@/lib/aipify/academy";
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";

type Props = {
  courseId: string;
  labels: Record<string, string>;
};

export function AcademyCoursePlayerPanel({ courseId, labels }: Props) {
  const router = useRouter();
  const [course, setCourse] = useState<LearnerCourse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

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
  }, [courseId, labels.courseUnavailable, labels.loadError]);

  useEffect(() => {
    void load();
  }, [load]);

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
          <Link href="/app/academy?tab=catalog" className="rounded-lg border border-gray-200 px-4 py-2 text-sm">
            {labels.backToCatalog}
          </Link>
        </div>
      </div>
    );
  }

  const completed = course.progress?.status === "completed";

  return (
    <div className="space-y-6">
      <Link href="/app/academy?tab=catalog" className="text-sm font-medium text-[#7C3AED]">
        {labels.backToCatalog}
      </Link>
      <article className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-xs text-gray-500">
          {course.issuer_name ?? labels.issuerAipify}
          {course.category_title ? ` · ${course.category_title}` : ""}
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-gray-900">{course.title}</h1>
        <p className="mt-3 text-sm text-gray-700">{course.description}</p>
        <p className="mt-3 text-xs text-gray-500">
          {course.duration_minutes} {labels.minutes}
          {course.progress ? ` · ${course.progress.progress_pct}%` : ""}
        </p>
        {course.description.trim().length === 0 && !(course.modules && course.modules.length > 0) ? (
          <p className="mt-4 text-sm text-amber-800">{labels.contentUnavailable}</p>
        ) : (
          <div className="mt-6 rounded-xl border border-gray-100 bg-gray-50 p-4 text-sm text-gray-800">
            {course.description}
          </div>
        )}
        {course.modules && course.modules.length > 0 ? (
          <ol className="mt-4 space-y-2">
            {course.modules
              .slice()
              .sort((a, b) => a.module_order - b.module_order)
              .map((module) => (
                <li key={module.id} className="rounded-lg border border-gray-100 px-3 py-2 text-sm text-gray-800">
                  {module.module_order}. {module.title}
                </li>
              ))}
          </ol>
        ) : null}
        {message ? <p className="mt-4 text-sm text-emerald-800">{message}</p> : null}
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
          ) : null}
          {course.progress && !completed && course.certification_required !== true ? (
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
  );
}
