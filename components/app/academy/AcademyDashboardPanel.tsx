"use client";

import { AipifyLoader } from "@/components/ui/aipify-loader";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  filterLearnerCourses,
  type LearnerCatalog,
  type LearnerCourse,
} from "@/lib/aipify/academy";
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";

type LearnerTab = "overview" | "catalog" | "mine" | "certificates" | "events";

type AcademyDashboardPanelProps = {
  labels: Record<string, string>;
};

function statusLabel(labels: Record<string, string>, status?: string) {
  switch (status) {
    case "completed":
      return labels.statusCompleted;
    case "in_progress":
      return labels.statusInProgress;
    case "enrolled":
      return labels.statusEnrolled;
    default:
      return labels.statusNotStarted;
  }
}

export function AcademyDashboardPanel({ labels }: AcademyDashboardPanelProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab = (searchParams.get("tab") as LearnerTab) || "overview";
  const categoryFromUrl = searchParams.get("category") || "all";
  const [catalog, setCatalog] = useState<LearnerCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [acting, setActing] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState(categoryFromUrl);

  useEffect(() => {
    setCategoryFilter(categoryFromUrl);
  }, [categoryFromUrl]);

  const setCategory = (next: string) => {
    setCategoryFilter(next);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", "catalog");
    if (next === "all") params.delete("category");
    else params.set("category", next);
    router.replace(`/app/academy?${params.toString()}`);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const res = await fetch("/api/aipify/academy/learner-catalog", {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (res.status === 401) {
      window.location.href = `/login?next=${encodeURIComponent("/app/academy")}`;
      return;
    }
    if (!res.ok) {
      setCatalog(null);
      setLoadError(labels.loadError);
      setLoading(false);
      return;
    }
    setCatalog((await res.json()) as LearnerCatalog);
    setLoading(false);
  }, [labels.loadError]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCourse = (courseId: string) => {
    router.push(`/app/academy/courses/${courseId}`);
  };

  const enrollCourse = async (course: LearnerCourse) => {
    setActing(`enroll-${course.id}`);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/aipify/academy/courses/${course.id}/enroll`, {
        method: "POST",
        credentials: "same-origin",
      });
      if (res.status === 401) {
        window.location.href = `/login?next=${encodeURIComponent(`/app/academy/courses/${course.id}`)}`;
        return;
      }
      const body = (await res.json().catch(() => null)) as { status?: string; error?: string } | null;
      if (!res.ok || body?.error || !body?.status) {
        setActionError(labels.enrollFailed);
        return;
      }
      setActionMessage(labels.enrollSuccess);
      openCourse(course.id);
    } catch {
      setActionError(labels.enrollFailed);
    } finally {
      setActing(null);
    }
  };

  const generateBriefing = async () => {
    setActing("briefing");
    setActionError(null);
    const res = await fetch("/api/aipify/academy/briefings/generate", { method: "POST" });
    if (!res.ok) {
      setActionError(labels.briefingFailed);
      setActing(null);
      return;
    }
    await load();
    setActing(null);
  };

  const categories = useMemo(() => {
    const fromPaths = (catalog?.learning_paths ?? []).map((path) => ({
      id: path.id,
      title: path.title,
      description: path.description,
    }));
    const fromCourses = (catalog?.courses ?? [])
      .filter((course) => course.category_id && course.category_title)
      .map((course) => ({
        id: course.category_id as string,
        title: course.category_title as string,
        description: "",
      }));
    const seen = new Set<string>();
    return [...fromPaths, ...fromCourses].filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [catalog]);

  const filteredCourses = useMemo(
    () => filterLearnerCourses(catalog?.courses ?? [], query, categoryFilter),
    [catalog, query, categoryFilter],
  );

  const enrolledCourses = (catalog?.courses ?? []).filter(
    (course) =>
      course.progress?.status === "in_progress" ||
      course.progress?.status === "enrolled" ||
      course.progress?.status === "completed",
  );
  const activeCourse = enrolledCourses.find(
    (course) => course.progress?.status === "in_progress" || course.progress?.status === "enrolled",
  );

  if (loading) return <AipifyLoader accessibilityLabel={labels.loading} centered />;
  if (loadError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6">
        <p className="text-sm text-rose-900">{loadError}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-3 rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white"
        >
          {labels.retry}
        </button>
      </div>
    );
  }
  if (!catalog?.has_customer) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6">
        <p className="text-sm text-gray-700">{labels.unavailable}</p>
      </div>
    );
  }

  const tabs: Array<{ id: LearnerTab; label: string }> = [
    { id: "overview", label: labels.tabOverview },
    { id: "catalog", label: labels.tabCatalog },
    { id: "mine", label: labels.tabMine },
    { id: "certificates", label: labels.tabCertificates },
    { id: "events", label: labels.tabEvents },
  ];

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-2" aria-label={labels.tabOverview}>
        {tabs.map((item) => {
          const selected = tab === item.id;
          return (
            <Link
              key={item.id}
              href={item.id === "overview" ? "/app/academy" : `/app/academy?tab=${item.id}`}
              className={`inline-flex items-center rounded-xl px-3 py-2 text-sm font-medium ${
                selected ? "border-2 border-[#16A34A] bg-white" : "border border-[#E0E3EB] bg-white"
              }`}
              aria-current={selected ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {actionMessage ? (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
          {actionMessage}
        </p>
      ) : null}
      {actionError ? (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-950">
          {actionError}
        </p>
      ) : null}

      {tab === "overview" ? (
        <section className="space-y-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">{labels.overviewTitle}</h2>
            <p className="mt-2 text-sm text-gray-600">{labels.overviewBody}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {activeCourse ? (
                <button
                  type="button"
                  onClick={() => openCourse(activeCourse.id)}
                  className="rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white"
                >
                  {labels.continueLearning}
                </button>
              ) : (
                <Link
                  href="/app/academy?tab=catalog"
                  className="rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white"
                >
                  {labels.getStarted}
                </Link>
              )}
              <button
                type="button"
                onClick={() => dispatchOpenKompis(labels.kompisPrompt)}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium"
              >
                {labels.askKompis}
              </button>
            </div>
          </div>

          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-gray-100 bg-white p-4">
              <dt className="text-xs text-gray-500">{labels.coursesCompleted}</dt>
              <dd className="mt-1 text-xl font-semibold">{enrolledCourses.filter((c) => c.progress?.status === "completed").length}</dd>
            </div>
            <div className="rounded-xl border border-gray-100 bg-white p-4">
              <dt className="text-xs text-gray-500">{labels.coursesInProgress}</dt>
              <dd className="mt-1 text-xl font-semibold">
                {enrolledCourses.filter((c) => c.progress?.status === "in_progress" || c.progress?.status === "enrolled").length}
              </dd>
            </div>
            <div className="rounded-xl border border-gray-100 bg-white p-4">
              <dt className="text-xs text-gray-500">{labels.digitalBadges}</dt>
              <dd className="mt-1 text-xl font-semibold">{catalog.digital_badges.length}</dd>
            </div>
          </dl>

          {categories.length > 0 ? (
            <section>
              <h3 className="text-sm font-semibold text-gray-900">{labels.categories}</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((category) => (
                  <Link
                    key={category.id}
                    href={`/app/academy?tab=catalog&category=${encodeURIComponent(category.id)}`}
                    onClick={() => setCategory(category.id)}
                    className="rounded-xl border border-gray-200 bg-white p-4"
                  >
                    <p className="font-medium text-gray-900">{category.title}</p>
                    {category.description ? <p className="mt-1 text-xs text-gray-600">{category.description}</p> : null}
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {catalog.recommendations.length > 0 ? (
            <section>
              <h3 className="text-sm font-semibold text-gray-900">{labels.recommendations}</h3>
              <ul className="mt-3 space-y-2">
                {catalog.recommendations.slice(0, 3).map((item) => (
                  <li key={item.id} className="rounded-xl border border-gray-100 bg-white px-4 py-3 text-sm">
                    <p className="font-medium text-gray-900">{item.title}</p>
                    <p className="mt-1 text-xs text-gray-600">{item.description}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {catalog.briefings.length > 0 ? (
            <section>
              <h3 className="text-sm font-semibold text-gray-900">{labels.recentBriefings}</h3>
              <ul className="mt-3 space-y-2">
                {catalog.briefings.map((briefing) => (
                  <li key={briefing.id} className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 text-sm">
                    {briefing.summary}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled={acting === "briefing"}
                onClick={() => void generateBriefing()}
                className="mt-3 text-sm font-medium text-[#7C3AED]"
              >
                {labels.generateBriefing}
              </button>
            </section>
          ) : (
            <button
              type="button"
              disabled={acting === "briefing"}
              onClick={() => void generateBriefing()}
              className="text-sm font-medium text-[#7C3AED]"
            >
              {labels.generateBriefing}
            </button>
          )}
        </section>
      ) : null}

      {tab === "catalog" ? (
        <section className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={labels.searchPlaceholder}
              className="min-w-[220px] flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm"
            />
            <select
              value={categoryFilter}
              onChange={(event) => setCategory(event.target.value)}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            >
              <option value="all">{labels.filterAll}</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.title}
                </option>
              ))}
            </select>
          </div>

          {filteredCourses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-6">
              <p className="font-medium text-gray-900">{labels.catalogEmptyTitle}</p>
              <p className="mt-2 text-sm text-gray-600">{labels.catalogEmptyBody}</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredCourses.map((course) => (
                <article key={course.id} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                  <p className="text-xs text-gray-500">
                    {course.issuer_name ?? labels.issuerAipify}
                    {course.category_title ? ` · ${course.category_title}` : ""}
                  </p>
                  <h3 className="mt-2 font-medium text-gray-900">{course.title}</h3>
                  <p className="mt-1 text-sm text-gray-600">{course.description}</p>
                  <p className="mt-2 text-xs text-gray-500">
                    {course.duration_minutes} {labels.minutes}
                    {course.progress ? ` · ${statusLabel(labels, course.progress.status)}` : ""}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {course.progress ? (
                      <button
                        type="button"
                        onClick={() => openCourse(course.id)}
                        className="rounded-md bg-[#7C3AED] px-3 py-1.5 text-xs font-medium text-white"
                      >
                        {course.progress.status === "completed" ? labels.reviewCourse : labels.continueLearning}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={acting === `enroll-${course.id}`}
                        onClick={() => void enrollCourse(course)}
                        className="rounded-md bg-[#7C3AED] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                      >
                        {labels.startCourse}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {tab === "mine" ? (
        <section>
          {enrolledCourses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-6">
              <p className="font-medium text-gray-900">{labels.mineEmptyTitle}</p>
              <p className="mt-2 text-sm text-gray-600">{labels.mineEmptyBody}</p>
              <Link href="/app/academy?tab=catalog" className="mt-4 inline-flex text-sm font-medium text-[#7C3AED]">
                {labels.getStarted}
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {enrolledCourses.map((course) => (
                <li key={course.id} className="rounded-xl border border-gray-200 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-gray-900">{course.title}</p>
                      <p className="mt-1 text-xs text-gray-600">
                        {statusLabel(labels, course.progress?.status)} · {course.progress?.progress_pct ?? 0}%
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCourse(course.id)}
                      className="rounded-md bg-[#7C3AED] px-3 py-1.5 text-xs font-medium text-white"
                    >
                      {course.progress?.status === "completed" ? labels.reviewCourse : labels.continueLearning}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "certificates" ? (
        <section>
          {catalog.digital_badges.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-6">
              <p className="font-medium text-gray-900">{labels.certificatesEmptyTitle}</p>
              <p className="mt-2 text-sm text-gray-600">{labels.certificatesEmptyBody}</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {catalog.digital_badges.map((badge) => (
                <li key={badge.id} className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm">
                  <p className="font-medium text-emerald-900">{badge.title}</p>
                  <p className="text-xs text-emerald-800">{labels.completionBadge}</p>
                </li>
              ))}
            </ul>
          )}
          <Link href="/app/sales-partner/academy" className="mt-4 inline-flex text-sm font-medium text-[#7C3AED]">
            {labels.openSellerAcademy}
          </Link>
        </section>
      ) : null}

      {tab === "events" ? (
        <section className="space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">{labels.upcomingEvents}</h3>
            {catalog.academy_events.length === 0 ? (
              <p className="mt-3 text-sm text-gray-600">{labels.eventsEmpty}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {catalog.academy_events.map((event) => (
                  <li key={event.id} className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm">
                    <p className="font-medium text-gray-900">{event.title}</p>
                    <p className="mt-1 text-xs text-gray-600">{event.description}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-900">{labels.resourceLibrary}</h3>
            {catalog.community_resources.length === 0 ? (
              <p className="mt-3 text-sm text-gray-600">{labels.resourcesEmpty}</p>
            ) : (
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {catalog.community_resources.map((resource) => (
                  <li key={resource.id} className="rounded-xl border border-gray-200 bg-white p-4 text-sm">
                    <p className="font-medium text-gray-900">{resource.title}</p>
                    <p className="mt-1 text-xs text-gray-600">{resource.description}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
