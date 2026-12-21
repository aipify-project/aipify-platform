"use client";

import { useEffect, useMemo, useState } from "react";
import { AipifyAlert } from "@/components/partners-portal/design/AipifyAlert";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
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
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";
import { formatLedgerPercent, ledgerNumericText } from "@/lib/sales-partner-commercial-product/ledger-numeric-display";

type WorkspaceTab = "details" | "chapters" | "questions" | "exam" | "language" | "materials" | "publish";

type ProductOption = { productId: string; productName: string; academyKey: string };
type Category = { id: string; title: string };
export type AcademyStudioLocaleOption = {
  id: string;
  displayName: string;
  nativeName: string;
  flagSrc: string | null;
  flagEmoji: string | null;
};

type Props = {
  course: AcademyCourse;
  labels: AcademyStudioLabels;
  locale: string;
  surface: AcademySurface;
  languages: string[];
  localeOptions?: AcademyStudioLocaleOption[];
  languageCatalogDynamic?: boolean | null;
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

function courseStatusKind(status: AcademyCourse["status"]) {
  if (status === "published") return "completed" as const;
  if (status === "archived") return "restricted" as const;
  return "waiting" as const;
}

function formatStudioDate(value: string | null | undefined, locale: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function storedExamCount(course: AcademyCourse): string {
  return typeof course.exam_question_count === "number" && course.exam_question_count > 0
    ? String(course.exam_question_count)
    : "";
}

export function AcademyStudioCourseWorkspace({
  course,
  labels,
  locale,
  surface,
  languages,
  localeOptions = [],
  languageCatalogDynamic = null,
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
  const [questionCount, setQuestionCount] = useState(storedExamCount(course));
  const [passMark, setPassMark] = useState(
    Number.isFinite(course.passing_threshold) ? String(course.passing_threshold) : "",
  );
  const [translationBusy, setTranslationBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [coverDirty, setCoverDirty] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<null | { kind: "back" } | { kind: "section"; section: WorkspaceTab }>(
    null,
  );
  const [pendingPublish, setPendingPublish] = useState<null | "unpublish" | "archive">(null);
  const [baselineProductId, setBaselineProductId] = useState(selectedProductId);
  const [baselineCategoryId, setBaselineCategoryId] = useState(selectedCategoryId);

  const detailsDirty =
    title !== course.title ||
    description !== course.description ||
    selectedCategoryId !== baselineCategoryId ||
    selectedProductId !== baselineProductId;
  const examDirty =
    questionCount !== storedExamCount(course) ||
    passMark !== (Number.isFinite(course.passing_threshold) ? String(course.passing_threshold) : "");
  const languageDirty = language !== course.language;
  const workspaceDirty = detailsDirty || examDirty || languageDirty || coverDirty;

  const courseParticipants = useMemo(
    () => participants.filter((row) => row.course_id === course.id),
    [course.id, participants],
  );
  const completedParticipants = courseParticipants.filter(
    (row) => row.status === "completed" || row.status === "passed" || row.progress_pct >= 100,
  ).length;
  const courseCertificates = certificates.filter((row) => row.course_id === course.id).length;
  const languageRows = (localeOptions.length > 0
    ? localeOptions
    : languages.map((id) => ({
        id,
        displayName: academyStudioLanguageLabel(id, labels, locale),
        nativeName: academyStudioLanguageLabel(id, labels, locale),
        flagSrc: null,
        flagEmoji: null,
      }))
  ).filter((row, index, all) => all.findIndex((item) => item.id === row.id) === index);

  const requestLeave = (next: { kind: "back" } | { kind: "section"; section: WorkspaceTab }) => {
    if (workspaceDirty) {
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
    setQuestionCount(storedExamCount(course));
    setPassMark(Number.isFinite(course.passing_threshold) ? String(course.passing_threshold) : "");
    setBaselineProductId(selectedProductId);
    setBaselineCategoryId(selectedCategoryId);
    // Reset product/category baselines only when the open course changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.description, course.exam_question_count, course.id, course.language, course.passing_threshold, course.title]);

  const examDisplay = academyStudioExamCountDisplay({ storedStudioCount: course.exam_question_count });
  const examRules = validateAcademyExamRules(
    { questionCount, passMark },
    { bankSize: course.questions.length, requireBank: true },
  );
  const legacyDraw = course.product_key
    ? academyLegacyIssuedDrawCount({
        productKey: course.product_key,
        storedCount: 0,
        bankCount: course.questions.length,
      })
    : course.questions.length;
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
    if (!title.trim()) {
      onNotice(labels.saveFailed ?? labels.youDecide, "error");
      return;
    }
    void onAction("update_course", {
      course_id: course.id,
      title: title.trim(),
      description,
      ...(selectedCategoryId ? { category_id: selectedCategoryId } : {}),
      ...(course.certification_required && selectedProductId
        ? isCompanyPublisher
          ? { product_id: selectedProductId, issuer_kind: "company" }
          : { product_key: selectedProductId, issuer_kind: "platform" }
        : {}),
    });
  };

  const saveExamRules = () => {
    if (!examRules.ok) {
      onNotice(
        examRules.error === "bank_too_small"
          ? labels.examRulesBankTooSmall ?? labels.examRulesInvalid ?? labels.youDecide
          : labels.examRulesInvalid ?? labels.youDecide,
        "error",
      );
      return;
    }
    void onAction("update_course", {
      course_id: course.id,
      title: course.title,
      passing_threshold: examRules.rules.passMark,
      exam_question_count: examRules.rules.questionCount,
    });
  };

  const saveLanguage = () => {
    void onAction("update_course", {
      course_id: course.id,
      title: course.title,
      language,
    });
  };

  const prepareLanguage = async (targetLocale: string, action: "prepare" | "translate") => {
    setTranslationBusy(true);
    try {
      const res = await fetch("/api/academy-studio/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          surface,
          course_id: course.id,
          target_locales: [targetLocale],
          scope: "course",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        plan?: { unitCount?: number };
        paid_translation_allowed?: boolean;
      };
      if (!res.ok || data.ok !== true) {
        onNotice(labels.translationPlanFailed ?? labels.saveFailed ?? labels.youDecide, "error");
        return;
      }
      const ready = (labels.translationPlanReady ?? labels.saved ?? labels.youDecide).replace(
        "{count}",
        String(data.plan?.unitCount ?? 0),
      );
      const paidClosed =
        action === "translate" && data.paid_translation_allowed !== true
          ? labels.translationPaidClosed ?? labels.translationReviewRequired ?? ""
          : labels.translationReviewRequired ?? "";
      onNotice(`${ready} ${paidClosed}`.trim(), action === "translate" ? "warning" : "info");
    } finally {
      setTranslationBusy(false);
    }
  };

  const materialRows = course.modules.flatMap((module) => {
    const content = parseAcademyModuleContent(module.content);
    const rows: Array<{ key: string; type: string; chapter: string; preview: string; href: string }> = [];
    if (content.image_url) {
      rows.push({
        key: `${module.id}-image`,
        type: labels.materialsImage ?? labels.chapterImageUpload ?? "",
        chapter: module.title,
        preview: content.image_alt || content.image_caption || module.title,
        href: content.image_url,
      });
    }
    if (content.video_url) {
      rows.push({
        key: `${module.id}-video`,
        type: labels.chapterVideoUrl ?? labels.materialsLink ?? "",
        chapter: module.title,
        preview: content.video_caption || module.title,
        href: content.video_url,
      });
    }
    for (const file of content.files) {
      rows.push({
        key: `${module.id}-file-${file.href}`,
        type: labels.materialsFile ?? labels.materialsFiles ?? "",
        chapter: module.title,
        preview: file.label,
        href: file.href,
      });
    }
    for (const link of content.links) {
      rows.push({
        key: `${module.id}-link-${link.href}`,
        type: labels.materialsLink ?? labels.materialsLinks ?? "",
        chapter: module.title,
        preview: link.label,
        href: link.href,
      });
    }
    return rows;
  });

  const publishBlocked =
    (course.certification_required && !selectedProductId) ||
    (typeof course.exam_question_count === "number" &&
      course.exam_question_count > 0 &&
      course.questions.length < course.exam_question_count);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <button type="button" onClick={() => requestLeave({ kind: "back" })} className="text-sm font-medium text-[#7C3AED]">
            {labels.backToCourses ?? labels.back}
          </button>
          <h2 className="mt-2 text-xl font-semibold text-gray-900">{courseTitle(course, locale)}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <AipifyStatusBadge kind={courseStatusKind(course.status)} label={labels.courseStatuses[course.status]} />
            <span className="text-sm text-gray-700">{academyStudioLanguageLabel(course.language, labels, locale)}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => dispatchOpenKompis(labels.kompisHelpCourse ?? labels.issuerReadiness?.kompisPrompt)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            {labels.issuerReadiness?.askKompis ?? labels.kompisHelpCourse ?? labels.youDecide}
          </button>
          <button
            type="button"
            onClick={() => setPreview((current) => !current)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            {labels.previewCourse ?? labels.quickActions.startCourse}
          </button>
        </div>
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
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          {course.cover_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- preview uses stored course cover
            <img
              src={course.cover_url}
              alt={course.cover_alt || courseTitle(course, locale)}
              className="mb-4 aspect-video w-full max-w-2xl rounded-xl object-cover"
            />
          ) : null}
          <h3 className="text-lg font-semibold text-gray-900">{courseTitle(course, locale)}</h3>
          <p className="mt-2 text-sm text-gray-700">{course.description}</p>
          <ol className="mt-3 space-y-3">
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
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,420px)]">
          <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <label className="flex max-w-xl flex-col gap-1 text-sm">
              <span>{labels.table.title}</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="flex max-w-xl flex-col gap-1 text-sm">
              <span>{labels.descriptionLabel ?? labels.table.title}</span>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="min-h-[96px] rounded-lg border border-gray-200 px-3 py-2 text-sm"
              />
            </label>
            {categories.length > 0 ? (
              <div className="max-w-xl">
                <AcademyStudioSelect
                  value={selectedCategoryId}
                  onChange={onSelectCategory}
                  label={labels.sections.categories ?? labels.table.title}
                  options={[
                    { value: "", label: labels.sections.categories ?? labels.table.title },
                    ...categories.map((category) => ({ value: category.id, label: category.title })),
                  ]}
                />
              </div>
            ) : null}
            {course.certification_required ? (
              products.length === 0 ? (
                <AipifyAlert tone="warning">{labels.noProductsForCourse}</AipifyAlert>
              ) : (
                <div className="max-w-xl">
                  <AcademyStudioSelect
                    value={selectedProductId}
                    onChange={onSelectProduct}
                    label={labels.selectProduct ?? labels.table.title}
                    options={products.map((product) => ({
                      value: isCompanyPublisher ? product.productId : product.academyKey,
                      label: product.productName,
                    }))}
                  />
                </div>
              )
            ) : null}
            <p className="text-sm text-gray-700">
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
            {detailsDirty ? (
              <AipifyAlert tone="info">{labels.unsavedChangesTitle ?? labels.unsavedChangesConfirm}</AipifyAlert>
            ) : null}
            {canPublish ? (
              <button
                type="button"
                disabled={busyId === course.id || !title.trim()}
                onClick={saveDetails}
                className="w-fit rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {labels.saveCourseDetails ?? labels.saveCourse}
              </button>
            ) : null}
          </div>
          {canPublish ? (
            <AcademyStudioCoverEditor
              course={course}
              labels={labels}
              locale={locale}
              surface={surface}
              busy={busyId === course.id}
              onCenter={onCenter}
              onNotice={onNotice}
              onDirtyChange={setCoverDirty}
            />
          ) : course.cover_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- read-only course image
            <img
              src={course.cover_url}
              alt={course.cover_alt || course.title}
              className="aspect-video w-full rounded-2xl object-cover"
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
        <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                {labels.examBankCard ?? labels.bankSizeLabel}
              </dt>
              <dd className="mt-1 text-xl font-semibold text-gray-900">{course.questions.length}</dd>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                {labels.examCountCard ?? labels.questionCountLabel}
              </dt>
              <dd className="mt-1 text-xl font-semibold text-gray-900">
                {examDisplay.kind === "configured"
                  ? examDisplay.count
                  : labels.examCountNotConfigured ?? labels.numericUnverified}
              </dd>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                {labels.examPassCard ?? labels.passMarkLabel}
              </dt>
              <dd className="mt-1 text-xl font-semibold text-gray-900">
                {ledgerNumericText(formatLedgerPercent(course.passing_threshold, locale), labels.numericUnverified ?? "")}
              </dd>
            </div>
          </dl>
          {examDisplay.kind !== "configured" ? (
            <AipifyAlert tone="warning" title={labels.examCountNotConfigured}>
              {labels.examCountNotConfiguredHelp}
              {` ${labels.examLegacyDrawHelp ?? ""} ${legacyDraw}`.trim()}
            </AipifyAlert>
          ) : null}
          <label className="flex max-w-sm flex-col gap-1 text-sm text-gray-700">
            <span>{labels.examQuestionCountField ?? labels.questionCountLabel}</span>
            <input
              value={questionCount}
              onChange={(event) => setQuestionCount(event.target.value.replace(/[^\d]/g, "").slice(0, 4))}
              inputMode="numeric"
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="flex max-w-sm flex-col gap-1 text-sm text-gray-700">
            <span>{labels.examPassMarkField ?? labels.passMarkLabel}</span>
            <input
              value={passMark}
              onChange={(event) => setPassMark(event.target.value.replace(/[^\d]/g, "").slice(0, 3))}
              inputMode="numeric"
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            />
          </label>
          <p className="text-sm text-gray-700">
            {labels.table.threshold}:{" "}
            {ledgerNumericText(formatLedgerPercent(course.passing_threshold, locale), labels.numericUnverified ?? "")}
            {examRules.ok
              ? ` · ${(labels.requiredCorrectLabel ?? "").replace(
                  "{count}",
                  String(academyRequiredCorrectCount(examRules.rules.questionCount, examRules.rules.passMark)),
                )}`
              : ""}
          </p>
          {!examRules.ok && (questionCount || passMark) ? (
            <AipifyAlert tone="warning">
              {examRules.error === "bank_too_small"
                ? labels.examRulesBankTooSmall ?? labels.examRulesInvalid
                : labels.examRulesInvalid ?? labels.youDecide}
            </AipifyAlert>
          ) : null}
          {canPublish ? (
            <button
              type="button"
              disabled={busyId === course.id || !examRules.ok}
              onClick={saveExamRules}
              className="rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {labels.saveExamRules ?? labels.saveCourse}
            </button>
          ) : null}
        </div>
      ) : null}

      {section === "language" ? (
        <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          {languageCatalogDynamic === false ? (
            <AipifyAlert tone="warning">{labels.languageCatalogFallback ?? labels.languageCatalogUnavailable}</AipifyAlert>
          ) : languageCatalogDynamic == null ? (
            <AipifyAlert tone="warning">{labels.languageCatalogUnavailable ?? labels.numericUnverified}</AipifyAlert>
          ) : null}
          <p className="text-sm text-gray-800">
            {labels.languageOriginal ?? labels.table.language}:{" "}
            <span className="font-medium">{academyStudioLanguageLabel(course.language, labels, locale)}</span>
          </p>
          <div className="max-w-xl">
            <AcademyStudioSelect
              value={language}
              onChange={(value) => setLanguage(value as AcademyCourse["language"])}
              label={labels.languageOriginal ?? labels.table.language}
              options={languageRows.map((item) => ({
                value: item.id,
                label: item.nativeName || item.displayName,
              }))}
            />
          </div>
          {canPublish ? (
            <button
              type="button"
              disabled={busyId === course.id || language === course.language}
              onClick={saveLanguage}
              className="rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {labels.saveLanguage ?? labels.saveCourse}
            </button>
          ) : null}
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-500">
                  <th className="px-2 py-2">{labels.languageTableLanguage ?? labels.table.language}</th>
                  <th className="px-2 py-2">{labels.languageTableStatus ?? labels.table.status}</th>
                  <th className="px-2 py-2">{labels.languageTableActions ?? labels.table.actions}</th>
                </tr>
              </thead>
              <tbody>
                {languageRows.map((row) => {
                  const original = row.id === course.language;
                  return (
                    <tr key={row.id} className="border-b border-gray-50">
                      <td className="px-2 py-2 text-gray-900">
                        <span className="inline-flex items-center gap-2">
                          {row.flagSrc ? (
                            // eslint-disable-next-line @next/next/no-img-element -- GLC flag metadata
                            <img src={row.flagSrc} alt="" className="h-4 w-6 rounded-sm object-cover" />
                          ) : row.flagEmoji ? (
                            <span aria-hidden>{row.flagEmoji}</span>
                          ) : null}
                          {row.nativeName || row.displayName || academyStudioLanguageLabel(row.id, labels, locale)}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-gray-700">
                        {original
                          ? labels.languageStatusOriginal ?? labels.table.language
                          : labels.languageStatusNotTranslated ?? labels.examCountNotConfigured}
                      </td>
                      <td className="px-2 py-2">
                        {original || !canPublish ? null : (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={translationBusy || busyId === course.id}
                              className="text-xs font-medium text-indigo-700 disabled:opacity-50"
                              onClick={() => void prepareLanguage(row.id, "prepare")}
                            >
                              {labels.languagePrepareAction ?? labels.prepareLanguageVersion ?? labels.table.language}
                            </button>
                            <button
                              type="button"
                              disabled={translationBusy || busyId === course.id}
                              className="text-xs font-medium text-indigo-700 disabled:opacity-50"
                              onClick={() => void prepareLanguage(row.id, "translate")}
                            >
                              {labels.languageTranslateAction ?? labels.prepareLanguageVersion ?? labels.table.language}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {section === "materials" ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          {materialRows.length === 0 ? (
            <p className="text-sm text-gray-600">{labels.materialsEmpty ?? labels.chaptersEmpty}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-500">
                    <th className="px-2 py-2">{labels.materialsType ?? labels.table.status}</th>
                    <th className="px-2 py-2">{labels.materialsChapter ?? labels.sections.modules}</th>
                    <th className="px-2 py-2">{labels.materialsPreview ?? labels.table.title}</th>
                    <th className="px-2 py-2">{labels.table.actions}</th>
                  </tr>
                </thead>
                <tbody>
                  {materialRows.map((row) => (
                    <tr key={row.key} className="border-b border-gray-50">
                      <td className="px-2 py-2 text-gray-700">{row.type}</td>
                      <td className="px-2 py-2 text-gray-700">{row.chapter}</td>
                      <td className="px-2 py-2 text-gray-900">{row.preview}</td>
                      <td className="px-2 py-2">
                        <a href={row.href} className="font-medium text-[#7C3AED]" rel="noreferrer" target="_blank">
                          {labels.materialsOpen ?? labels.previewCourse ?? labels.table.actions}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {section === "publish" && canPublish ? (
        <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-gray-700">{labels.publishStatus ?? labels.table.status}</span>
            <AipifyStatusBadge kind={courseStatusKind(course.status)} label={labels.courseStatuses[course.status]} />
          </div>
          <p className="text-sm text-gray-700">
            {labels.publishAudience ?? labels.table.audience}: {labels.audiences[course.audience]}
          </p>
          <p className="text-sm text-gray-700">
            {labels.publishLanguageStatus ?? labels.table.language}:{" "}
            {academyStudioLanguageLabel(course.language, labels, locale)}
          </p>
          {course.published_at ? (
            <p className="text-sm text-gray-700">
              {labels.publishedAt ?? labels.table.status}: {formatStudioDate(course.published_at, locale)}
            </p>
          ) : null}
          <div>
            <p className="text-sm font-medium text-gray-900">{labels.publishRequirements ?? labels.publishMissing}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-gray-700">
              {course.certification_required && !selectedProductId ? (
                <li>{labels.publishBlockProduct ?? labels.noProductsForCourse}</li>
              ) : null}
              {typeof course.exam_question_count === "number" &&
              course.exam_question_count > 0 &&
              course.questions.length < course.exam_question_count ? (
                <li>{labels.publishBlockBank ?? labels.examRulesBankTooSmall}</li>
              ) : null}
              {!publishBlocked ? (
                <li>{labels.publishReady ?? labels.courseStatuses.published}</li>
              ) : null}
            </ul>
          </div>
          {course.status !== "published" && course.status !== "archived" ? (
            <button
              type="button"
              disabled={busyId === course.id || publishBlocked}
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
              onClick={() => setPendingPublish("unpublish")}
              className="rounded-lg border border-amber-200 px-3 py-2 text-sm text-amber-800"
            >
              {labels.unpublishCourse}
            </button>
          ) : null}
          {course.status !== "archived" ? (
            <button
              type="button"
              disabled={busyId === course.id}
              onClick={() => setPendingPublish("archive")}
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
      <SalesPartnerConfirmDialog
        open={Boolean(pendingPublish)}
        title={
          pendingPublish === "archive"
            ? labels.archiveCourse ?? labels.table.actions
            : labels.unpublishCourse ?? labels.table.actions
        }
        body={
          pendingPublish === "archive"
            ? labels.archiveConfirm ?? labels.removeChapterConfirm ?? labels.youDecide
            : labels.unpublishConfirm ?? labels.removeChapterConfirm ?? labels.youDecide
        }
        confirmLabel={
          pendingPublish === "archive"
            ? labels.archiveCourse ?? labels.table.actions
            : labels.unpublishCourse ?? labels.table.actions
        }
        cancelLabel={labels.cancelEdit ?? labels.back}
        busy={busyId === course.id}
        onCancel={() => setPendingPublish(null)}
        onConfirm={() => {
          const next = pendingPublish;
          setPendingPublish(null);
          if (next === "unpublish") void onAction("unpublish_course", { course_id: course.id, published: false });
          if (next === "archive") void onAction("archive_course", { course_id: course.id });
        }}
      />
    </section>
  );
}
