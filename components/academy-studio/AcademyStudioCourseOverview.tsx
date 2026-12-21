"use client";

import { AipifyAlert } from "@/components/partners-portal/design/AipifyAlert";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AcademyStudioSelect } from "@/components/academy-studio/AcademyStudioSelect";
import {
  academyStudioExamCountDisplay,
  academyStudioLanguageLabel,
  type AcademyCourse,
  type AcademyStudioLabels,
} from "@/lib/academy-studio";
import {
  academyCourseDisplayTitle,
  academyProductDisplayName,
  isAcademyProductId,
} from "@/lib/certified-sales-partner/academy/product-labels";
import { formatLedgerPercent, ledgerNumericText } from "@/lib/sales-partner-commercial-product/ledger-numeric-display";

type Category = { id: string; title: string };

type Props = {
  courses: AcademyCourse[];
  kpiCourses: AcademyCourse[];
  labels: AcademyStudioLabels;
  locale: string;
  query: string;
  statusFilter: string;
  productFilter: string;
  categoryFilter: string;
  audienceFilter: string;
  languageFilter: string;
  page: number;
  categories: Category[];
  languages: string[];
  productOptions: Array<{ value: string; label: string }>;
  onQuery: (value: string) => void;
  onStatusFilter: (value: string) => void;
  onProductFilter: (value: string) => void;
  onCategoryFilter: (value: string) => void;
  onAudienceFilter: (value: string) => void;
  onLanguageFilter: (value: string) => void;
  onPage: (value: number) => void;
  onCreate: () => void;
  onOpen: (courseId: string) => void;
};

const PAGE_SIZE = 12;

function courseTitle(course: AcademyCourse, locale: string): string {
  if (course.product_key && isAcademyProductId(course.product_key)) {
    return academyCourseDisplayTitle(course.product_key, locale);
  }
  return course.title;
}

function productLabel(course: AcademyCourse, locale: string, fallback: string): string {
  if (course.product_key && isAcademyProductId(course.product_key)) {
    return academyProductDisplayName(course.product_key, locale);
  }
  return course.product_key || fallback;
}

function courseStatusKind(status: AcademyCourse["status"]) {
  if (status === "published") return "completed" as const;
  if (status === "archived") return "restricted" as const;
  return "waiting" as const;
}

function pageRangeLabel(
  labels: AcademyStudioLabels,
  page: number,
  pageSize: number,
  total: number,
): string {
  if (total < 1) return "";
  const from = page * pageSize + 1;
  const to = Math.min(total, page * pageSize + pageSize);
  return (labels.pageRange ?? "{from}–{to} / {total}")
    .replace("{from}", String(from))
    .replace("{to}", String(to))
    .replace("{total}", String(total));
}

export function AcademyStudioCourseOverview({
  courses,
  kpiCourses,
  labels,
  locale,
  query,
  statusFilter,
  productFilter,
  categoryFilter,
  audienceFilter,
  languageFilter,
  page,
  categories,
  languages,
  productOptions,
  onQuery,
  onStatusFilter,
  onProductFilter,
  onCategoryFilter,
  onAudienceFilter,
  onLanguageFilter,
  onPage,
  onCreate,
  onOpen,
}: Props) {
  const published = kpiCourses.filter((course) => course.status === "published").length;
  const chapters = kpiCourses.reduce((sum, course) => sum + course.modules.length, 0);
  const questions = kpiCourses.reduce((sum, course) => sum + course.questions.length, 0);
  const pageCount = Math.max(1, Math.ceil(courses.length / PAGE_SIZE));
  const pageRows = courses.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            {labels.courseAdministration ?? labels.sections.courses}
          </h2>
          <p className="mt-1 text-sm text-gray-600">{labels.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onCreate}
          className="rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white"
        >
          {labels.createCourseCta ?? labels.quickActions.createCourse}
        </button>
      </div>
      <dl className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3">
          <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
            {labels.overviewPublishedCourses ?? labels.overview.activeCourses}
          </dt>
          <dd className="mt-1 text-xl font-semibold text-gray-900">{published}</dd>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3">
          <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
            {labels.overviewChapters ?? labels.table.modules}
          </dt>
          <dd className="mt-1 text-xl font-semibold text-gray-900">{chapters}</dd>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3">
          <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
            {labels.overviewQuestions ?? labels.bankSizeLabel}
          </dt>
          <dd className="mt-1 text-xl font-semibold text-gray-900">{questions}</dd>
        </div>
      </dl>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm text-gray-700">
          <span>{labels.filterSearch ?? labels.searchCourses ?? labels.table.title}</span>
          <input
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder={labels.searchCourses ?? labels.table.title}
            className="min-h-10 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-gray-700">
          <span>{labels.table.status}</span>
          <AcademyStudioSelect
            value={statusFilter}
            onChange={onStatusFilter}
            label={labels.table.status}
            options={[
              { value: "all", label: labels.filterAllStatuses ?? labels.table.status },
              { value: "draft", label: labels.courseStatuses.draft },
              { value: "published", label: labels.courseStatuses.published },
              { value: "archived", label: labels.courseStatuses.archived },
            ]}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-gray-700">
          <span>{labels.selectProduct ?? labels.table.title}</span>
          <AcademyStudioSelect
            value={productFilter}
            onChange={onProductFilter}
            label={labels.selectProduct ?? labels.table.title}
            options={[
              { value: "all", label: labels.filterAllProducts ?? labels.selectProduct ?? labels.table.title },
              ...productOptions,
            ]}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-gray-700">
          <span>{labels.sections.categories ?? labels.table.title}</span>
          <AcademyStudioSelect
            value={categoryFilter}
            onChange={onCategoryFilter}
            label={labels.sections.categories ?? labels.table.title}
            options={[
              { value: "all", label: labels.filterAllCategories ?? labels.sections.categories ?? labels.table.title },
              ...categories.map((category) => ({ value: category.id, label: category.title })),
            ]}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-gray-700">
          <span>{labels.table.audience}</span>
          <AcademyStudioSelect
            value={audienceFilter}
            onChange={onAudienceFilter}
            label={labels.table.audience}
            options={[
              { value: "all", label: labels.filterAllAudiences ?? labels.table.audience },
              { value: "customers", label: labels.audiences.customers },
              { value: "growth_partners", label: labels.audiences.growth_partners },
              { value: "both", label: labels.audienceBoth ?? labels.audiences.customers },
            ]}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-gray-700">
          <span>{labels.table.language}</span>
          <AcademyStudioSelect
            value={languageFilter}
            onChange={onLanguageFilter}
            label={labels.table.language}
            options={[
              { value: "all", label: labels.filterAllLanguages ?? labels.table.language },
              ...languages.map((language) => ({
                value: language,
                label: academyStudioLanguageLabel(language, labels, locale),
              })),
            ]}
          />
        </label>
      </div>
      {courses.length === 0 ? (
        <AipifyAlert
          tone="info"
          actions={
            <button type="button" onClick={onCreate} className="font-medium underline">
              {labels.createCourseCta ?? labels.quickActions.createCourse}
            </button>
          }
        >
          {labels.coursesEmptySearch ?? labels.emptyState}
        </AipifyAlert>
      ) : (
        <ul className="space-y-3">
          {pageRows.map((course) => {
            const exam = academyStudioExamCountDisplay({ storedStudioCount: course.exam_question_count });
            return (
              <li key={course.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                {course.cover_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- overview thumbnail uses stored cover
                  <img
                    src={course.cover_url}
                    alt={course.cover_alt || courseTitle(course, locale)}
                    className="h-16 w-28 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-28 shrink-0 items-center justify-center rounded-lg bg-[#F0EAFE] text-xs text-[#5B21B6]">
                    {labels.courseCoverEmpty ?? labels.courseCover}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-gray-900">{courseTitle(course, locale)}</p>
                    <AipifyStatusBadge kind={courseStatusKind(course.status)} label={labels.courseStatuses[course.status]} />
                  </div>
                  <p className="mt-1 text-sm text-gray-700">
                    {productLabel(course, locale, labels.selectProduct ?? "")} · {labels.audiences[course.audience]} ·{" "}
                    {academyStudioLanguageLabel(course.language, labels, locale)}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    {labels.table.duration}: {course.estimated_duration_minutes} · {labels.table.modules}:{" "}
                    {course.modules.length} · {labels.bankSizeLabel}: {course.questions.length} ·{" "}
                    {labels.questionCountLabel}:{" "}
                    {exam.kind === "configured"
                      ? exam.count
                      : labels.examCountNotConfigured ?? labels.numericUnverified}{" "}
                    · {labels.table.threshold}:{" "}
                    {ledgerNumericText(formatLedgerPercent(course.passing_threshold, locale), labels.numericUnverified ?? "")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpen(course.id)}
                  className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-[#7C3AED]"
                >
                  {labels.openCourse ?? labels.editCourse}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {courses.length > 0 ? (
        <p className="text-xs text-gray-600">{pageRangeLabel(labels, page, PAGE_SIZE, courses.length)}</p>
      ) : null}
      {courses.length > PAGE_SIZE ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={page === 0}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs disabled:opacity-50"
            onClick={() => onPage(Math.max(0, page - 1))}
          >
            {labels.previousPage ?? labels.back}
          </button>
          <button
            type="button"
            disabled={page + 1 >= pageCount}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs disabled:opacity-50"
            onClick={() => onPage(page + 1)}
          >
            {labels.nextPage ?? labels.table.actions}
          </button>
        </div>
      ) : null}
    </section>
  );
}
