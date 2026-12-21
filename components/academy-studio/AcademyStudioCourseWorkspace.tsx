"use client";

import { useEffect, useMemo, useState } from "react";
import { AipifyAlert } from "@/components/partners-portal/design/AipifyAlert";
import { SalesPartnerConfirmDialog } from "@/components/app/sales-partner-commercial/SalesPartnerConfirmDialog";
import { AcademyStudioCoverEditor } from "@/components/academy-studio/AcademyStudioCoverEditor";
import { AcademyStudioModuleEditor } from "@/components/academy-studio/AcademyStudioModuleEditor";
import { AcademyStudioQuestionEditor } from "@/components/academy-studio/AcademyStudioQuestionEditor";
import { AcademyStudioSelect } from "@/components/academy-studio/AcademyStudioSelect";
import { AcademyModuleContentView } from "@/components/app/academy/AcademyModuleContentView";
import {
  academyLegacyIssuedDrawCount,
  academyRequiredCorrectCount,
  academyStudioExamCountDisplay,
  academyStudioLanguageLabel,
  parseAcademyModuleContent,
  validateAcademyExamRules,
  type AcademyCourse,
  type AcademyStudioLabels,
  type AcademySurface,
} from "@/lib/academy-studio";
import {
  academyCourseDisplayTitle,
  isAcademyProductId,
} from "@/lib/certified-sales-partner/academy/product-labels";
import { formatLedgerPercent, ledgerNumericText } from "@/lib/sales-partner-commercial-product/ledger-numeric-display";

type WorkspaceTab = "details" | "chapters" | "questions" | "exam" | "language" | "materials" | "publish";

type ProductOption = { productId: string; productName: string; academyKey: string };
type Category = { id: string; title: string };

type Props = {
  course: AcademyCourse;
  labels: AcademyStudioLabels;
  locale: string;
  surface: AcademySurface;
  languages: string[];
  categories: Category[];
  products: ProductOption[];
  isCompanyPublisher: boolean;
  canPublish: boolean;
  busyId: string | null;
  selectedProductId: string;
  selectedCategoryId: string;
  section: WorkspaceTab;
  participants: Array<{ course_id: string; learner_name: string; status: string; progress_pct: number }>;
  certificates: Array<{ course_id: string; status: string }>;
  participantsUnavailable: boolean;
  certificatesUnavailable: boolean;
  onSection: (section: WorkspaceTab) => void;
  onBack: () => void;
  onSelectProduct: (productId: string) => void;
  onSelectCategory: (categoryId: string) => void;
  onAction: (action: string, payload: Record<string, unknown>) => Promise<void>;
  onCenter: (center: unknown) => void;
  onNotice: (notice: string, tone?: "success" | "error" | "warning" | "info") => void;
};

function courseTitle(course: AcademyCourse, locale: string): string {
  if (course.product_key && isAcademyProductId(course.product_key)) {
    return academyCourseDisplayTitle(course.product_key, locale);
  }
  return course.title;
}

export function AcademyStudioCourseWorkspace({
  course,
  labels,
  locale,
  surface,
  languages,
  categories,
  products,
  isCompanyPublisher,
  canPublish,
  busyId,
  selectedProductId,
  selectedCategoryId,
  section,
  participants,
  certificates,
  participantsUnavailable,
  certificatesUnavailable,
  onSection,
  onBack,
  onSelectProduct,
  onSelectCategory,
  onAction,
  onCenter,
  onNotice,
}: Props) {
  const [title, setTitle] = useState(course.title);
  const [description, setDescription] = useState(course.description);
  const [language, setLanguage] = useState(course.language);
  const [questionCount, setQuestionCount] = useState(
    typeof course.exam_question_count === "number" && course.exam_question_count > 0
      ? String(course.exam_question_count)
      : "",
  );
  const [passMark, setPassMark] = useState(
    Number.isFinite(course.passing_threshold) ? String(course.passing_threshold) : "",
  );
  const [translationTarget, setTranslationTarget] = useState("");
  const [translationBusy, setTranslationBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<null | { kind: "back" } | { kind: "section"; section: WorkspaceTab }>(
    null,
  );

  const detailsDirty =
    title !== course.title ||
    description !== course.description ||
    language !== course.language ||
    questionCount !==
      (typeof course.exam_question_count === "number" && course.exam_question_count > 0
        ? String(course.exam_question_count)
        : "") ||
    passMark !== (Number.isFinite(course.passing_threshold) ? String(course.passing_threshold) : "");

  const courseParticipants = useMemo(
    () => participants.filter((row) => row.course_id === course.id),
    [course.id, participants],
  );
  const completedParticipants = courseParticipants.filter(
    (row) => row.status === "completed" || row.status === "passed" || row.progress_pct >= 100,
  ).length;
  const courseCertificates = certificates.filter((row) => row.course_id === course.id).length;

  const requestLeave = (next: { kind: "back" } | { kind: "section"; section: WorkspaceTab }) => {
    if (detailsDirty) {
      setPendingLeave(next);
      return;
    }
    if (next.kind === "back") onBack();
    else onSection(next.section);
  };

  useEffect(() => {
    setTitle(course.title);
    setDescription(course.description);
    setLanguage(course.language);
    setQuestionCount(
      typeof course.exam_question_count === "number" && course.exam_question_count > 0
        ? String(course.exam_question_count)
        : "",
    );
    setPassMark(Number.isFinite(course.passing_threshold) ? String(course.passing_threshold) : "");
  }, [course.description, course.exam_question_count, course.language, course.passing_threshold, course.title]);

  const examDisplay = academyStudioExamCountDisplay({ storedStudioCount: course.exam_question_count });
  const tabs: Array<{ id: WorkspaceTab; label: string }> = [
    { id: "details", label: labels.courseWorkspaceTabs?.details ?? labels.sections.courses },
    { id: "chapters", label: labels.courseWorkspaceTabs?.chapters ?? labels.sections.modules },
    { id: "questions", label: labels.courseWorkspaceTabs?.questions ?? labels.bankSizeLabel ?? labels.sections.assessments },
    { id: "exam", label: labels.courseWorkspaceTabs?.exam ?? labels.questionCountLabel ?? labels.table.threshold },
    { id: "language", label: labels.courseWorkspaceTabs?.language ?? labels.table.language },
    { id: "materials", label: labels.courseWorkspaceTabs?.materials ?? labels.sections.materials ?? labels.sections.modules },
    { id: "publish", label: labels.courseWorkspaceTabs?.publish ?? labels.quickActions.publishCourse },
  ];

  const publishPayload = isCompanyPublisher
    ? {
        course_id: course.id,
        title: course.title,
        issuer_kind: "company" as const,
        audience:
          course.audience === "growth_partners" || course.certification_required
            ? ("company_sellers" as const)
            : course.audience === "both"
              ? ("both" as const)
              : ("customers" as const),
        locale: course.language,
        certification_required: course.certification_required,
        learning_kind: course.certification_required ? "certification" : "general",
        product_id: course.certification_required ? selectedProductId : undefined,
        category_id: selectedCategoryId || undefined,
      }
    : {
        course_id: course.id,
        title: course.title,
        issuer_kind: "platform" as const,
        audience:
          course.audience === "growth_partners" || course.certification_required
            ? ("aipify_sellers" as const)
            : course.audience === "both"
              ? ("both" as const)
              : ("customers" as const),
        locale: course.language,
        certification_required: course.certification_required,
        learning_kind: course.certification_required ? "certification" : "general",
        product_key: course.certification_required ? selectedProductId : undefined,
        category_id: selectedCategoryId || undefined,
      };

  const saveDetails = () => {
    const rules = validateAcademyExamRules({
      questionCount: questionCount || course.exam_question_count,
      passMark: passMark || course.passing_threshold,
    });
    if (!title.trim()) {
      onNotice(labels.saveFailed ?? labels.youDecide, "error");
      return;
    }
    void onAction("update_course", {
      course_id: course.id,
      title: title.trim(),
      description,
      language,
      ...(rules.ok
        ? { passing_threshold: rules.rules.passMark, exam_question_count: rules.rules.questionCount }
        : {}),
      ...(selectedCategoryId ? { category_id: selectedCategoryId } : {}),
      ...(course.certification_required && selectedProductId
        ? isCompanyPublisher
          ? { product_id: selectedProductId, issuer_kind: "company" }
          : { product_key: selectedProductId, issuer_kind: "platform" }
        : {}),
    });
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <button type="button" onClick={() => requestLeave({ kind: "back" })} className="text-sm font-medium text-[#7C3AED]">
            {labels.backToCourses ?? labels.back}
          </button>
          <h2 className="mt-2 text-xl font-semibold text-gray-900">{courseTitle(course, locale)}</h2>
          <p className="mt-1 text-sm text-gray-600">
            {labels.courseStatuses[course.status]} · {academyStudioLanguageLabel(course.language, labels, locale)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPreview((current) => !current)}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        >
          {labels.previewCourse ?? labels.quickActions.startCourse}
        </button>
      </div>
      <nav className="flex flex-wrap gap-2" aria-label={courseTitle(course, locale)}>
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => requestLeave({ kind: "section", section: item.id })}
            className={`inline-flex items-center rounded-xl px-3 py-2 text-sm font-medium ${
              section === item.id ? "border-2 border-[#16A34A] bg-white" : "border border-[#E0E3EB] bg-white"
            }`}
            aria-current={section === item.id ? "page" : undefined}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {preview ? (
        <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
          <p className="text-sm text-gray-700">{course.description}</p>
          <ol className="mt-3 space-y-2">
            {course.modules
              .slice()
              .sort((a, b) => a.module_order - b.module_order)
              .map((module) => (
                <li key={module.id} className="rounded-lg border border-gray-100 bg-white px-3 py-2 text-sm">
                  <p className="font-medium">
                    {module.module_order}. {module.title}
                  </p>
                  <AcademyModuleContentView
                    content={module.content}
                    emptyLabel={labels.chaptersEmpty ?? labels.youDecide}
                  />
                </li>
              ))}
          </ol>
        </div>
      ) : null}

      {section === "details" ? (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-4">
            <label className="flex flex-col gap-1 text-sm">
              <span>{labels.table.title}</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span>{labels.descriptionLabel ?? labels.table.title}</span>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="min-h-[96px] rounded-lg border border-gray-200 px-3 py-2 text-sm"
              />
            </label>
            {categories.length > 0 ? (
              <AcademyStudioSelect
                value={selectedCategoryId}
                onChange={onSelectCategory}
                label={labels.sections.categories ?? labels.table.title}
                options={[
                  { value: "", label: labels.sections.categories ?? labels.table.title },
                  ...categories.map((category) => ({ value: category.id, label: category.title })),
                ]}
              />
            ) : null}
            {course.certification_required ? (
              products.length === 0 ? (
                <AipifyAlert tone="warning">{labels.noProductsForCourse}</AipifyAlert>
              ) : (
                <AcademyStudioSelect
                  value={selectedProductId}
                  onChange={onSelectProduct}
                  label={labels.selectProduct ?? labels.table.title}
                  options={products.map((product) => ({
                    value: isCompanyPublisher ? product.productId : product.academyKey,
                    label: product.productName,
                  }))}
                />
              )
            ) : null}
            <p className="text-xs text-gray-500">
              {labels.table.audience}: {labels.audiences[course.audience]} · {labels.table.duration}:{" "}
              {course.estimated_duration_minutes} · {labels.table.modules}: {course.modules.length} ·{" "}
              {labels.bankSizeLabel}: {course.questions.length}
            </p>
            {participantsUnavailable ? (
              <AipifyAlert tone="warning">{labels.participantsUnavailable ?? labels.numericUnverified}</AipifyAlert>
            ) : courseParticipants.length === 0 ? (
              <p className="text-sm text-gray-600">{labels.noCourseParticipants ?? labels.participantsEmpty}</p>
            ) : (
              <p className="text-sm text-gray-700">
                {labels.courseParticipants ?? labels.sections.participants}: {courseParticipants.length} ·{" "}
                {labels.courseCompleted ?? labels.progressStatuses?.completed ?? labels.table.status}:{" "}
                {completedParticipants}
              </p>
            )}
            {certificatesUnavailable ? (
              <AipifyAlert tone="warning">{labels.certificatesUnavailable ?? labels.numericUnverified}</AipifyAlert>
            ) : (
              <p className="text-sm text-gray-700">
                {labels.courseCertificates ?? labels.sections.certificates}: {courseCertificates}
              </p>
            )}
            {canPublish ? (
              <button
                type="button"
                disabled={busyId === course.id || !title.trim()}
                onClick={saveDetails}
                className="w-fit rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {labels.saveCourse}
              </button>
            ) : null}
          </div>
          {canPublish ? (
            <AcademyStudioCoverEditor
              course={course}
              labels={labels}
              surface={surface}
              busy={busyId === course.id}
              onCenter={onCenter}
              onNotice={onNotice}
            />
          ) : null}
        </div>
      ) : null}

      {section === "chapters" && canPublish ? (
        <AcademyStudioModuleEditor
          course={course}
          labels={labels}
          surface={surface}
          busy={busyId === course.id}
          onCenter={onCenter}
          onNotice={onNotice}
        />
      ) : null}

      {section === "questions" && canPublish ? (
        <AcademyStudioQuestionEditor
          course={course}
          labels={labels}
          surface={surface}
          busy={busyId === course.id}
          onCenter={onCenter}
          onNotice={onNotice}
        />
      ) : null}

      {section === "exam" ? (
        <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-700">
            {labels.bankSizeLabel}: {course.questions.length}
          </p>
          <p className="text-sm text-gray-700">
            {labels.questionCountLabel}:{" "}
            {examDisplay.kind === "configured"
              ? examDisplay.count
              : labels.examCountNotConfigured ?? labels.numericUnverified}
          </p>
          {examDisplay.kind !== "configured" ? (
            <AipifyAlert tone="warning" title={labels.examCountNotConfigured}>
              {labels.examCountNotConfiguredHelp}
              {course.product_key
                ? ` ${labels.examLegacyDrawHelp ?? ""} ${academyLegacyIssuedDrawCount({
                    productKey: course.product_key,
                    storedCount: 0,
                    bankCount: course.questions.length,
                  })}`
                : ""}
            </AipifyAlert>
          ) : null}
          <label className="flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm">
            <span>{labels.questionCountLabel}</span>
            <input
              value={questionCount}
              onChange={(event) => setQuestionCount(event.target.value.replace(/[^\d]/g, "").slice(0, 4))}
              inputMode="numeric"
              className="w-16 bg-transparent text-right outline-none"
            />
          </label>
          <label className="flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm">
            <span>{labels.passMarkLabel}</span>
            <input
              value={passMark}
              onChange={(event) => setPassMark(event.target.value.replace(/[^\d]/g, "").slice(0, 3))}
              inputMode="numeric"
              className="w-16 bg-transparent text-right outline-none"
            />
            <span>%</span>
          </label>
          <p className="text-xs text-gray-500">
            {labels.table.threshold}:{" "}
            {ledgerNumericText(formatLedgerPercent(course.passing_threshold, locale), labels.numericUnverified ?? "")}
            {(() => {
              const rules = validateAcademyExamRules({ questionCount, passMark });
              if (!rules.ok) return "";
              return ` · ${(labels.requiredCorrectLabel ?? "").replace(
                "{count}",
                String(academyRequiredCorrectCount(rules.rules.questionCount, rules.rules.passMark)),
              )}`;
            })()}
          </p>
          {canPublish ? (
            <button
              type="button"
              disabled={
                busyId === course.id ||
                !validateAcademyExamRules({ questionCount, passMark }).ok
              }
              onClick={saveDetails}
              className="rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {labels.saveCourse}
            </button>
          ) : null}
        </div>
      ) : null}

      {section === "language" ? (
        <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
          <AcademyStudioSelect
            value={language}
            onChange={setLanguage}
            label={labels.table.language}
            options={languages.map((item) => ({
              value: item,
              label: academyStudioLanguageLabel(item, labels, locale),
            }))}
          />
          {canPublish ? (
            <button
              type="button"
              disabled={busyId === course.id}
              onClick={saveDetails}
              className="rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {labels.saveCourse}
            </button>
          ) : null}
          {languages.filter((item) => item !== course.language).length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <AcademyStudioSelect
                value={translationTarget}
                onChange={setTranslationTarget}
                label={labels.prepareLanguageVersion ?? labels.table.language}
                options={languages
                  .filter((item) => item !== course.language)
                  .map((item) => ({
                    value: item,
                    label: academyStudioLanguageLabel(item, labels, locale),
                  }))}
              />
              <button
                type="button"
                disabled={!translationTarget || translationBusy || busyId === course.id}
                className="text-sm font-medium text-indigo-700 disabled:opacity-50"
                onClick={() => {
                  void (async () => {
                    setTranslationBusy(true);
                    try {
                      const res = await fetch("/api/academy-studio/translate", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          surface,
                          course_id: course.id,
                          target_locales: [translationTarget],
                          scope: "course",
                        }),
                      });
                      const data = (await res.json().catch(() => ({}))) as {
                        ok?: boolean;
                        plan?: { unitCount?: number };
                      };
                      if (!res.ok || data.ok !== true) {
                        onNotice(labels.translationPlanFailed ?? labels.saveFailed ?? labels.youDecide, "error");
                        return;
                      }
                      const ready = (labels.translationPlanReady ?? labels.saved ?? labels.youDecide).replace(
                        "{count}",
                        String(data.plan?.unitCount ?? 0),
                      );
                      onNotice(`${ready} ${labels.translationReviewRequired ?? ""}`.trim(), "info");
                    } finally {
                      setTranslationBusy(false);
                    }
                  })();
                }}
              >
                {labels.prepareLanguageVersion ?? labels.table.language}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {section === "materials" ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-4">
          {course.modules.flatMap((module) => {
            const content = parseAcademyModuleContent(module.content);
            const assets = [
              ...content.files,
              ...content.links,
              ...(content.image_url
                ? [{ label: content.image_alt || content.image_caption || module.title, href: content.image_url }]
                : []),
            ];
            return assets.map((asset) => (
              <p key={`${module.id}-${asset.href}`} className="text-sm text-gray-700">
                {module.title}:{" "}
                <a href={asset.href} className="font-medium text-[#7C3AED]" rel="noreferrer" target="_blank">
                  {asset.label}
                </a>
              </p>
            ));
          })}
          {course.modules.every((module) => {
            const content = parseAcademyModuleContent(module.content);
            return !content.image_url && content.files.length === 0 && content.links.length === 0;
          }) ? (
            <p className="text-sm text-gray-600">{labels.materialsEmpty ?? labels.chaptersEmpty}</p>
          ) : null}
        </div>
      ) : null}

      {section === "publish" && canPublish ? (
        <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
          {course.certification_required && !selectedProductId ? (
            <AipifyAlert tone="warning">{labels.publishMissing ?? labels.noProductsForCourse}</AipifyAlert>
          ) : null}
          {course.status !== "published" && course.status !== "archived" ? (
            <button
              type="button"
              disabled={
                busyId === course.id ||
                (course.certification_required && !selectedProductId) ||
                (typeof course.exam_question_count === "number" &&
                  course.exam_question_count > 0 &&
                  course.questions.length < course.exam_question_count)
              }
              onClick={() => void onAction("publish_course", publishPayload)}
              className="rounded-lg bg-green-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {labels.quickActions.publishCourse}
            </button>
          ) : null}
          {course.status === "published" ? (
            <button
              type="button"
              disabled={busyId === course.id}
              onClick={() => void onAction("unpublish_course", { course_id: course.id, published: false })}
              className="rounded-lg border border-amber-200 px-3 py-2 text-sm text-amber-800"
            >
              {labels.unpublishCourse}
            </button>
          ) : null}
          {course.status !== "archived" ? (
            <button
              type="button"
              disabled={busyId === course.id}
              onClick={() => void onAction("archive_course", { course_id: course.id })}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            >
              {labels.archiveCourse}
            </button>
          ) : null}
        </div>
      ) : null}
      <SalesPartnerConfirmDialog
        open={Boolean(pendingLeave)}
        title={labels.unsavedChangesTitle ?? labels.unsavedChangesConfirm ?? labels.youDecide}
        body={labels.unsavedChangesConfirm ?? labels.youDecide}
        confirmLabel={labels.leaveWithoutSaving ?? labels.backToCourses ?? labels.back}
        cancelLabel={labels.keepEditing ?? labels.cancelEdit ?? labels.back}
        onCancel={() => setPendingLeave(null)}
        onConfirm={() => {
          const next = pendingLeave;
          setPendingLeave(null);
          if (!next) return;
          if (next.kind === "back") onBack();
          else onSection(next.section);
        }}
      />
    </section>
  );
}
