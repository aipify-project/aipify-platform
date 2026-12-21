"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PlatformEmptyState } from "@/components/platform/PlatformEmptyState";
import { AipifyAlert } from "@/components/partners-portal/design/AipifyAlert";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AcademyStudioSelect } from "@/components/academy-studio/AcademyStudioSelect";
import {
  DIFFICULTY_BADGES,
  parseAcademyStudioCenter,
  STATUS_BADGES,
  type AcademyCourse,
  type AcademyStudioCenter,
  type AcademyStudioLabels,
  type AcademySurface,
} from "@/lib/academy-studio";
import { AcademyStudioModuleEditor } from "@/components/academy-studio/AcademyStudioModuleEditor";
import { AcademyStudioQuestionEditor } from "@/components/academy-studio/AcademyStudioQuestionEditor";
import { AcademyModuleContentView } from "@/components/app/academy/AcademyModuleContentView";
import { parseAcademyModuleContent } from "@/lib/academy-studio/module-content";
import {
  academyCourseDisplayTitle,
  academyProductDisplayName,
  isAcademyProductId,
} from "@/lib/certified-sales-partner/academy/product-labels";
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";
import { isAcademyStudioSeedTitle } from "@/lib/aipify/academy/legacy-seed";
import { formatLedgerPercent, ledgerNumericText } from "@/lib/sales-partner-commercial-product/ledger-numeric-display";
import {
  academyRequiredCorrectCount,
  validateAcademyExamRules,
} from "@/lib/academy-studio/exam-rules";

type StudioNoticeTone = "success" | "error" | "warning" | "info";

function studioAlertTone(tone: StudioNoticeTone) {
  if (tone === "error") return "danger" as const;
  return tone;
}

type StudioTab =
  | "overview"
  | "categories"
  | "courses"
  | "participants"
  | "certificates"
  | "materials"
  | "settings";

type CompanyIssuerMissingField =
  | "legalName"
  | "organizationNumber"
  | "country"
  | "logo"
  | "currency";

type CompanyIssuerReadiness = {
  ready: boolean;
  missing: CompanyIssuerMissingField[];
};

type CompanyCourseProductFamily = {
  productId: string;
  productName: string;
  academyKey: string;
};

type AcademyStudioPanelProps = {
  surface: AcademySurface;
  labels: AcademyStudioLabels;
  backHref: string;
  locale?: string;
};

type StudioCategory = {
  id: string;
  title: string;
  description: string;
  sort_order?: number;
};

type StudioParticipant = {
  course_id: string;
  course_title: string;
  learner_name: string;
  status: string;
  progress_pct: number;
  last_module_order?: number | null;
};

type StudioCertificate = {
  id: string;
  kind?: string;
  course_id: string;
  course_title: string;
  product_key?: string | null;
  learner_name: string;
  status: string;
  score?: number | null;
  issued_at?: string | null;
};

function OverviewCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white px-5 py-4 shadow-sm">
      <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</dt>
      <dd className="mt-2 text-2xl font-semibold text-gray-900">{value}</dd>
    </div>
  );
}

function Pill({ label, className }: { label: string; className: string }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${className}`}>
      {label}
    </span>
  );
}

function studioLanguageLabel(code: string, labels: AcademyStudioLabels, locale: string): string {
  const known = labels.languages[code];
  if (known) return known;
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

function formatStudioPercent(
  value: number | null | undefined,
  locale: string,
  unverified: string,
): string {
  return ledgerNumericText(formatLedgerPercent(value, locale), unverified);
}

function certificateStatusLabel(status: string, labels: AcademyStudioLabels): string {
  if (status === "passed") return labels.certStatuses.certified ?? status;
  if (status === "revoked") return labels.certStatuses.suspended ?? status;
  return labels.certStatuses[status as keyof typeof labels.certStatuses] ?? labels.progressStatuses?.[status] ?? status;
}

function formatStudioDate(value: string | null | undefined, locale: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
}

function certificateCourseTitle(row: StudioCertificate, locale: string): string {
  const key = row.product_key ?? row.course_title;
  if (key && isAcademyProductId(key)) return academyProductDisplayName(key, locale);
  return row.course_title;
}

export function AcademyStudioPanel({ surface, labels, backHref, locale = "en" }: AcademyStudioPanelProps) {
  const [center, setCenter] = useState<AcademyStudioCenter | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [exportPreview, setExportPreview] = useState<string | null>(null);
  const [catalogNotice, setCatalogNotice] = useState<string | null>(null);
  const [catalogNoticeTone, setCatalogNoticeTone] = useState<StudioNoticeTone>("success");
  const [issuerReadiness, setIssuerReadiness] = useState<CompanyIssuerReadiness | null>(null);
  const [companyProducts, setCompanyProducts] = useState<CompanyCourseProductFamily[]>([]);
  const [productByCourse, setProductByCourse] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<StudioTab>("overview");
  const [createKind, setCreateKind] = useState<"general" | "certification">("general");
  const [createAudience, setCreateAudience] = useState<"employees" | "sellers" | "both">("employees");
  const [categories, setCategories] = useState<StudioCategory[]>([]);
  const [categoryTitle, setCategoryTitle] = useState("");
  const [categoryDescription, setCategoryDescription] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryNotice, setCategoryNotice] = useState<string | null>(null);
  const [createCategoryId, setCreateCategoryId] = useState("");
  const [categoryByCourse, setCategoryByCourse] = useState<Record<string, string>>({});
  const [courseQuery, setCourseQuery] = useState("");
  const [courseStatusFilter, setCourseStatusFilter] = useState("all");
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [previewCourseId, setPreviewCourseId] = useState<string | null>(null);
  const [studioLanguages, setStudioLanguages] = useState<string[]>([]);
  const [createLanguage, setCreateLanguage] = useState(locale || "en");
  const [createProductId, setCreateProductId] = useState("");
  const [createPassMark, setCreatePassMark] = useState("");
  const [createQuestionCount, setCreateQuestionCount] = useState("");
  const [editLanguage, setEditLanguage] = useState("en");
  const [categoryNoticeTone, setCategoryNoticeTone] = useState<StudioNoticeTone>("success");
  const [platformProducts, setPlatformProducts] = useState<CompanyCourseProductFamily[]>([]);
  const [participants, setParticipants] = useState<StudioParticipant[]>([]);
  const [participantsUnavailable, setParticipantsUnavailable] = useState(false);
  const [certificates, setCertificates] = useState<StudioCertificate[]>([]);
  const [certificatesUnavailable, setCertificatesUnavailable] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const overviewPromise = fetch(`/api/academy-studio/overview?surface=${surface}`);
    const readinessPromise =
      surface === "app" ? fetch("/api/academy-studio/issuer-readiness") : Promise.resolve(null);
    const productsPromise =
      surface === "app"
        ? fetch("/api/academy-studio/company-products")
        : surface === "platform" || surface === "super"
          ? fetch(`/api/academy-studio/platform-products?locale=${encodeURIComponent(locale)}`)
          : Promise.resolve(null);
    const [res, readinessRes, productsRes] = await Promise.all([
      overviewPromise,
      readinessPromise,
      productsPromise,
    ]);
    const parsed = res.ok ? parseAcademyStudioCenter(await res.json()) : null;
    if (parsed) setCenter(parsed);
    const languagesRes = await fetch("/api/academy-studio/languages");
    if (languagesRes.ok) {
      const payload = (await languagesRes.json()) as { languages?: string[] };
      const nextLanguages = Array.isArray(payload.languages)
        ? payload.languages.filter((code) => typeof code === "string" && code.trim())
        : [];
      setStudioLanguages(nextLanguages);
      if (nextLanguages.length > 0 && !nextLanguages.includes(createLanguage)) {
        setCreateLanguage(nextLanguages[0] ?? "en");
      }
    } else if (parsed?.supported_languages?.length) {
      setStudioLanguages(parsed.supported_languages);
    }
    if (readinessRes?.ok) {
      const payload = (await readinessRes.json()) as CompanyIssuerReadiness;
      setIssuerReadiness({
        ready: payload.ready === true,
        missing: Array.isArray(payload.missing) ? payload.missing : [],
      });
    } else if (surface === "app") {
      setIssuerReadiness(null);
    }
    if (productsRes?.ok) {
      const payload = (await productsRes.json()) as {
        products?: Array<CompanyCourseProductFamily & { productKey?: string }>;
      };
      const products = Array.isArray(payload.products)
        ? payload.products.map((product) => ({
            productId: product.productId,
            productName: product.productName,
            academyKey: product.academyKey ?? product.productKey ?? product.productId,
          }))
        : [];
      if (surface === "app") setCompanyProducts(products);
      else setPlatformProducts(products);
      setProductByCourse((current) => {
        const next = { ...current };
        const company = surface === "app";
        for (const course of parsed?.courses ?? []) {
          const stored = course.product_key?.trim();
          const match = stored
            ? products.find((product) => product.academyKey === stored || product.productId === stored)
            : undefined;
          if (match) next[course.id] = company ? match.productId : match.academyKey;
          else if (!next[course.id] && products.length === 1) {
            next[course.id] = company ? products[0]!.productId : products[0]!.academyKey;
          }
        }
        return next;
      });
    } else if (surface === "app") {
      setCompanyProducts([]);
    } else {
      setPlatformProducts([]);
    }
    const categoriesRes = await fetch(`/api/academy-studio/categories?surface=${surface}`);
    if (categoriesRes.ok) {
      const payload = (await categoriesRes.json()) as {
        categories?: StudioCategory[];
      };
      const nextCategories = Array.isArray(payload.categories) ? payload.categories : [];
      setCategories(
        [...nextCategories].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.title.localeCompare(b.title)),
      );
    } else {
      setCategories([]);
    }
    const participantsRes = await fetch(`/api/academy-studio/participants?surface=${surface}`);
    if (participantsRes.ok) {
      const payload = (await participantsRes.json()) as { participants?: StudioParticipant[] };
      setParticipants(Array.isArray(payload.participants) ? payload.participants : []);
      setParticipantsUnavailable(false);
    } else {
      setParticipants([]);
      setParticipantsUnavailable(true);
    }
    const certificatesRes = await fetch(`/api/academy-studio/certificates?surface=${surface}`);
    if (certificatesRes.ok) {
      const payload = (await certificatesRes.json()) as { certificates?: StudioCertificate[] };
      setCertificates(Array.isArray(payload.certificates) ? payload.certificates : []);
      setCertificatesUnavailable(false);
    } else {
      setCertificates([]);
      setCertificatesUnavailable(true);
    }
    setLoading(false);
  }, [locale, surface]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAction = useCallback(
    async (action: string, payload: Record<string, unknown> = {}) => {
      const id = String(payload.course_id ?? action);
      setBusyId(id);
      setCatalogNotice(null);
      setCatalogNoticeTone("success");
      try {
        const res = await fetch("/api/academy-studio/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, payload, surface }),
        });
        const data = (await res.json()) as {
          error?: string;
          center?: AcademyStudioCenter;
          action?: { export?: unknown };
          seller_catalog?:
            | { ok: true; course_key: string; csp_course_id: string }
            | { ok: false; error: string; rpc_unavailable?: boolean };
        };
        if (!res.ok) {
          setCatalogNoticeTone("error");
          if (data.error === "company_unavailable") {
            setCatalogNotice(labels.noProductsForCourse ?? labels.sellerCatalog.syncFailed);
          } else if (data.error === "product_family_required") {
            setCatalogNotice(labels.issuerReadiness?.productFamilyRequired ?? labels.noProductsForCourse ?? labels.sellerCatalog.syncFailed);
          } else if (data.error === "product_family_course_exists") {
            setCatalogNotice(
              labels.issuerReadiness?.productFamilyCourseExists ?? labels.sellerCatalog.syncFailed,
            );
          } else if (data.error === "unpublish_unavailable") {
            setCatalogNotice(labels.unpublishUnavailable ?? labels.sellerCatalog.syncFailed);
          } else if (data.error === "categories_unavailable" || data.error === "category_unavailable") {
            setCatalogNotice(labels.categoriesUnavailable ?? labels.sellerCatalog.syncPending);
          } else if (
            data.error === "exam_rules_storage_pending" ||
            data.error === "product_storage_pending" ||
            data.error === "bank_too_small" ||
            data.error === "exam_rules_invalid" ||
            data.error === "question_count_required" ||
            data.error === "question_count_invalid" ||
            data.error === "pass_mark_required" ||
            data.error === "pass_mark_invalid"
          ) {
            setCatalogNotice(
              data.error === "bank_too_small"
                ? labels.examRulesBankTooSmall ?? labels.examRulesInvalid ?? labels.youDecide
                : data.error === "exam_rules_storage_pending"
                  ? labels.examRulesStoragePending ?? labels.examRulesInvalid ?? labels.youDecide
                  : data.error === "product_storage_pending"
                    ? labels.productStoragePending ?? labels.examRulesStoragePending ?? labels.youDecide
                    : labels.examRulesInvalid ?? labels.youDecide,
            );
          } else if (action === "archive_course" || action === "unpublish_course") {
            setCatalogNotice(labels.unpublishUnavailable ?? labels.sellerCatalog.syncFailed);
          } else if (data.seller_catalog && data.seller_catalog.ok === false) {
            setCatalogNotice(
              data.seller_catalog.rpc_unavailable
                ? labels.sellerCatalog.syncPending
                : labels.sellerCatalog.syncFailed,
            );
          } else {
            setCatalogNotice(labels.sellerCatalog.syncFailed);
          }
          if (data.center) setCenter(data.center);
          return;
        }
        if (data.center) setCenter(data.center);
        else await load();
        if (action === "export_fiverr_package" && data.action?.export) {
          setExportPreview(JSON.stringify(data.action.export, null, 2));
        }
        if (action === "update_course") {
          setCatalogNotice(labels.saved ?? labels.youDecide);
          setEditingCourseId(null);
        }
        if (action === "archive_course") {
          setCatalogNotice(labels.courseArchived ?? labels.saved ?? labels.youDecide);
        }
        if (action === "publish_course" && data.seller_catalog) {
          if (data.seller_catalog.ok) {
            const keyLine = labels.sellerCatalog.courseKey.replace(
              "{key}",
              data.seller_catalog.course_key,
            );
            setCatalogNotice(`${labels.sellerCatalog.synced} ${keyLine}`);
          } else if (data.seller_catalog.rpc_unavailable) {
            setCatalogNoticeTone("warning");
            setCatalogNotice(labels.sellerCatalog.syncPending);
          } else {
            setCatalogNoticeTone("error");
            setCatalogNotice(labels.sellerCatalog.syncFailed);
          }
        }
      } finally {
        setBusyId(null);
      }
    },
    [load, surface, labels.sellerCatalog, labels.issuerReadiness]
  );

  const recommendationText = (key: string, count?: number) => {
    const template = labels.recommendations[key as keyof typeof labels.recommendations] ?? key.replace(/_/g, " ");
    return template.replace("{count}", String(count ?? 0));
  };

  if (loading && !center) {
    return <AipifyLoader accessibilityLabel={labels.loading} centered fullPage />;
  }

  if (!center?.has_access) {
    return (
      <PlatformEmptyState
        title={labels.emptyStateTitle ?? labels.emptyState}
        message={labels.emptyStateDescription ?? labels.emptyState}
        secondaryAction={{
          label: labels.viewDocumentation ?? labels.back,
          href: "/app/settings/employee-knowledge",
        }}
      />
    );
  }

  const overview = center.overview;
  const analytics = center.analytics;
  const isSuper = surface === "super";
  const isPartner = surface === "partner";
  /** Platform + Super publish Aipify-issuer courses; APP publishes company-issuer courses. */
  const isPlatformPublisher = surface === "super" || surface === "platform";
  const isCompanyPublisher = surface === "app";
  const canPublish = isPlatformPublisher || isCompanyPublisher;
  const visibleCourses = (center.courses ?? []).filter((course) => {
    if (isAcademyStudioSeedTitle(course.title)) return false;
    if (courseStatusFilter !== "all" && course.status !== courseStatusFilter) return false;
    const needle = courseQuery.trim().toLowerCase();
    if (!needle) return true;
    return (
      course.title.toLowerCase().includes(needle) ||
      course.description.toLowerCase().includes(needle)
    );
  });
  const previewCourse = (center.courses ?? []).find((course) => course.id === previewCourseId) ?? null;
  const tabs: Array<{ id: StudioTab; label: string }> = [
    { id: "overview", label: labels.sections.overview },
    { id: "categories", label: labels.sections.categories ?? labels.sections.courses },
    { id: "courses", label: labels.sections.courses },
    { id: "participants", label: labels.sections.participants ?? labels.sections.analytics },
    { id: "certificates", label: labels.sections.certificates ?? labels.sections.assessments },
    { id: "materials", label: labels.sections.materials ?? labels.sections.modules },
    { id: "settings", label: labels.sections.settings ?? labels.sections.workflow },
  ];

  return (
    <div className="space-y-8">
      <nav className="flex flex-wrap gap-2" aria-label={labels.title}>
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center rounded-xl px-3 py-2 text-sm font-medium ${
              tab === item.id ? "border-2 border-[#16A34A] bg-white" : "border border-[#E0E3EB] bg-white"
            }`}
            aria-current={tab === item.id ? "page" : undefined}
          >
            {item.label}
          </button>
        ))}
      </nav>
      <header className="space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">{labels.title}</h1>
            <p className="mt-1 text-sm text-gray-600">{labels.subtitle}</p>
          </div>
          <Link href={backHref} className="text-sm text-indigo-700 hover:text-indigo-900">
            {labels.back}
          </Link>
        </div>
        {labels.principle ? <AipifyAlert tone="info">{labels.principle}</AipifyAlert> : null}
        {catalogNotice ? (
          <AipifyAlert tone={studioAlertTone(catalogNoticeTone)}>{catalogNotice}</AipifyAlert>
        ) : null}
        {isCompanyPublisher &&
        labels.issuerReadiness &&
        issuerReadiness &&
        issuerReadiness.missing.length > 0 ? (
          <AipifyAlert tone="warning" title={labels.issuerReadiness.title}>
            <p>{labels.issuerReadiness.body}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {issuerReadiness.missing.includes("legalName") ? (
                <li>{labels.issuerReadiness.missingLegalName}</li>
              ) : null}
              {issuerReadiness.missing.includes("organizationNumber") ? (
                <li>{labels.issuerReadiness.missingOrganizationNumber}</li>
              ) : null}
              {issuerReadiness.missing.includes("country") ? (
                <li>{labels.issuerReadiness.missingCountry}</li>
              ) : null}
              {issuerReadiness.missing.includes("logo") ? (
                <li>{labels.issuerReadiness.missingLogo}</li>
              ) : null}
              {issuerReadiness.missing.includes("currency") ? (
                <li>{labels.issuerReadiness.missingCurrency}</li>
              ) : null}
            </ul>
            <div className="mt-3 flex flex-wrap gap-3">
              <Link href="/app/profile?tab=company" className="font-medium text-indigo-800 hover:text-indigo-950">
                {labels.issuerReadiness.openCompanyProfile}
              </Link>
              <Link
                href="/app/sales-partner/settings?tab=recruitment"
                className="font-medium text-indigo-800 hover:text-indigo-950"
              >
                {labels.issuerReadiness.openRecruitment}
              </Link>
              <Link
                href="/app/sales-partner/products"
                className="font-medium text-indigo-800 hover:text-indigo-950"
              >
                {labels.issuerReadiness.openProducts}
              </Link>
              <Link
                href="/app/support/requests?new=1&category=account&intent=customer_profile_change"
                className="font-medium text-indigo-800 hover:text-indigo-950"
              >
                {labels.issuerReadiness.requestChange}
              </Link>
              <button
                type="button"
                onClick={() => dispatchOpenKompis(labels.issuerReadiness?.kompisPrompt)}
                className="font-medium text-indigo-800 hover:text-indigo-950"
              >
                {labels.issuerReadiness.askKompis}
              </button>
            </div>
          </AipifyAlert>
        ) : null}
      </header>

      {tab === "overview" && overview ? (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
            {labels.sections.overview}
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <OverviewCard label={labels.overview.activeCourses} value={overview.active_courses} />
            {isCompanyPublisher ? null : (
              <>
                <OverviewCard label={labels.overview.certifiedUsers} value={overview.certified_users} />
                <OverviewCard label={labels.overview.expiringCertifications} value={overview.expiring_certifications} />
                <OverviewCard label={labels.overview.completionRate} value={formatStudioPercent(overview.completion_rate, locale, labels.numericUnverified ?? labels.youDecide)} />
              </>
            )}
            <OverviewCard label={labels.overview.coursesRequiringReview} value={overview.courses_requiring_review} />
            <OverviewCard label={labels.overview.recommendedImprovements} value={overview.recommended_improvements} />
          </dl>
        </section>
      ) : null}

      {tab === "categories" ? (
        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">{labels.sections.categories ?? labels.sections.courses}</h2>
          <p className="mt-1 text-sm text-gray-600">{labels.categoriesHelp ?? labels.youDecide}</p>
          {categoryNotice ? (
            <div className="mt-3">
              <AipifyAlert tone={studioAlertTone(categoryNoticeTone)}>{categoryNotice}</AipifyAlert>
            </div>
          ) : null}
          {canPublish ? (
            <form
              className="mt-4 flex flex-wrap gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void (async () => {
                  const res = await fetch("/api/academy-studio/categories", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      surface,
                      title: categoryTitle.trim(),
                      description: categoryDescription.trim(),
                      ...(editingCategoryId ? { category_id: editingCategoryId } : {}),
                    }),
                  });
                  if (!res.ok) {
                    setCategoryNoticeTone("error");
                    setCategoryNotice(labels.categoriesUnavailable ?? labels.sellerCatalog.syncPending);
                    return;
                  }
                  const saved = (await res.json()) as { id?: string; title?: string; ok?: boolean };
                  if (saved.ok === false) {
                    setCategoryNoticeTone("error");
                    setCategoryNotice(labels.categoriesUnavailable ?? labels.sellerCatalog.syncPending);
                    return;
                  }
                  const readback = await fetch(`/api/academy-studio/categories?surface=${surface}`);
                  const listed = readback.ok
                    ? ((await readback.json()) as { categories?: StudioCategory[] })
                    : { categories: [] };
                  const nextCategories = Array.isArray(listed.categories) ? listed.categories : [];
                  const confirmed = nextCategories.some(
                    (category) =>
                      (saved.id && category.id === saved.id) ||
                      category.title.trim().toLowerCase() === categoryTitle.trim().toLowerCase(),
                  );
                  setCategories(
                    [...nextCategories].sort(
                      (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.title.localeCompare(b.title),
                    ),
                  );
                  if (!confirmed) {
                    setCategoryNoticeTone("error");
                    setCategoryNotice(labels.categoriesUnavailable ?? labels.sellerCatalog.syncPending);
                    return;
                  }
                  setCategoryTitle("");
                  setCategoryDescription("");
                  setEditingCategoryId(null);
                  setCategoryNoticeTone("success");
                  setCategoryNotice(labels.categorySaved ?? labels.saved ?? null);
                })();
              }}
            >
              <input
                value={categoryTitle}
                onChange={(event) => setCategoryTitle(event.target.value)}
                placeholder={labels.table.title}
                className="min-w-[200px] flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm"
              />
              <input
                value={categoryDescription}
                onChange={(event) => setCategoryDescription(event.target.value)}
                placeholder={labels.descriptionLabel ?? labels.table.title}
                className="min-w-[200px] flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={!categoryTitle.trim()}
                className="rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {editingCategoryId
                  ? (labels.saveCourse ?? labels.quickActions.createCategory ?? labels.quickActions.createCourse)
                  : (labels.quickActions.createCategory ?? labels.quickActions.createCourse)}
              </button>
            </form>
          ) : null}
          {categories.length === 0 ? (
            <p className="mt-4 text-sm text-gray-600">{labels.categoriesEmpty ?? labels.emptyState}</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {categories.map((category, index) => (
                <li
                  key={category.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-gray-100 px-3 py-2 text-sm"
                >
                  <div>
                    <p className="font-medium text-gray-900">{category.title}</p>
                    {category.description ? <p className="text-xs text-gray-600">{category.description}</p> : null}
                  </div>
                  {canPublish ? (
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        disabled={index === 0}
                        className="text-xs font-medium text-indigo-700 disabled:opacity-40"
                        onClick={() => {
                          void (async () => {
                            const next = [...categories];
                            const swap = next[index - 1];
                            if (!swap) return;
                            next[index - 1] = category;
                            next[index] = swap;
                            for (const [order, row] of next.entries()) {
                              const res = await fetch("/api/academy-studio/categories", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  surface,
                                  category_id: row.id,
                                  title: row.title,
                                  description: row.description,
                                  sort_order: order,
                                }),
                              });
                              if (!res.ok) {
                                setCategoryNotice(labels.categoriesUnavailable ?? labels.sellerCatalog.syncPending);
                                return;
                              }
                            }
                            setCategoryNotice(labels.categorySaved ?? labels.saved ?? null);
                            await load();
                          })();
                        }}
                      >
                        {labels.moveCategoryUp ?? labels.editCategory}
                      </button>
                      <button
                        type="button"
                        disabled={index === categories.length - 1}
                        className="text-xs font-medium text-indigo-700 disabled:opacity-40"
                        onClick={() => {
                          void (async () => {
                            const next = [...categories];
                            const swap = next[index + 1];
                            if (!swap) return;
                            next[index + 1] = category;
                            next[index] = swap;
                            for (const [order, row] of next.entries()) {
                              const res = await fetch("/api/academy-studio/categories", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  surface,
                                  category_id: row.id,
                                  title: row.title,
                                  description: row.description,
                                  sort_order: order,
                                }),
                              });
                              if (!res.ok) {
                                setCategoryNotice(labels.categoriesUnavailable ?? labels.sellerCatalog.syncPending);
                                return;
                              }
                            }
                            setCategoryNotice(labels.categorySaved ?? labels.saved ?? null);
                            await load();
                          })();
                        }}
                      >
                        {labels.moveCategoryDown ?? labels.editCategory}
                      </button>
                      <button
                        type="button"
                        className="text-xs font-medium text-indigo-700"
                        onClick={() => {
                          setEditingCategoryId(category.id);
                          setCategoryTitle(category.title);
                          setCategoryDescription(category.description);
                        }}
                      >
                        {labels.editCategory ?? labels.editCourse}
                      </button>
                      <button
                        type="button"
                        className="text-xs font-medium text-amber-800"
                        onClick={() => {
                          void (async () => {
                            const res = await fetch("/api/academy-studio/categories", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                surface,
                                action: "archive",
                                category_id: category.id,
                              }),
                            });
                            if (!res.ok) {
                              setCategoryNotice(labels.categoriesUnavailable ?? labels.sellerCatalog.syncPending);
                              return;
                            }
                            setCategoryNotice(labels.categoryArchived ?? labels.saved ?? null);
                            await load();
                          })();
                        }}
                      >
                        {labels.archiveCategory ?? labels.unpublishCourse}
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "courses" && canPublish && center.workflow && center.workflow.length > 0 ? (
        <section id="academy-create-course" className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">{labels.sections.workflow}</h2>
          <p className="mt-1 text-xs text-gray-500">{labels.workflow.title}</p>
          <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {center.workflow.map((step) => (
              <li key={step.step} className="rounded-lg border border-indigo-100 bg-indigo-50/40 px-3 py-2 text-sm">
                <span className="font-medium">{labels.workflowSteps[step.step]}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-gray-600">{labels.productFirstHelp}</p>
          {(isCompanyPublisher ? companyProducts : platformProducts).length === 0 ? (
            <div className="mt-3">
              <AipifyAlert
                tone="warning"
                actions={
                  <Link
                    href={isCompanyPublisher ? "/app/sales-partner/products" : "/platform/sellers/products"}
                    className="font-medium underline"
                  >
                    {labels.openOwnProducts ?? labels.issuerReadiness?.openProducts}
                  </Link>
                }
              >
                {labels.noProductsForCourse}
              </AipifyAlert>
            </div>
          ) : null}
          <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            <AcademyStudioSelect
              value={createProductId}
              onChange={setCreateProductId}
              label={labels.selectProduct ?? labels.issuerReadiness?.selectProductFamily ?? labels.table.title}
              placeholder={labels.selectProduct ?? labels.issuerReadiness?.selectProductFamily}
              options={(isCompanyPublisher ? companyProducts : platformProducts).map((product) => ({
                value: isCompanyPublisher ? product.productId : product.academyKey,
                label: product.productName,
              }))}
            />
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={labels.table.title}
              className="min-h-10 rounded-lg border border-gray-200 px-3 py-2 text-sm"
            />
            <AcademyStudioSelect
              value={createCategoryId}
              onChange={setCreateCategoryId}
              label={labels.sections.categories ?? labels.table.title}
              placeholder={labels.sections.categories ?? labels.table.title}
              options={[
                { value: "", label: labels.sections.categories ?? labels.table.title },
                ...categories.map((category) => ({ value: category.id, label: category.title })),
              ]}
            />
            <AcademyStudioSelect
              value={createKind}
              onChange={(value) => setCreateKind(value as "general" | "certification")}
              label={labels.courseTypes?.certification ?? labels.quickActions.createCourse}
              options={[
                { value: "general", label: labels.courseTypes?.general ?? labels.quickActions.createCourse },
                { value: "certification", label: labels.courseTypes?.certification ?? labels.quickActions.publishCourse },
              ]}
            />
            <AcademyStudioSelect
              value={createAudience}
              onChange={(value) => setCreateAudience(value as "employees" | "sellers" | "both")}
              label={labels.table.audience}
              options={[
                { value: "employees", label: labels.audiences.customers },
                { value: "sellers", label: labels.audiences.growth_partners },
                { value: "both", label: labels.audienceBoth ?? labels.audiences.customers },
              ]}
            />
            <AcademyStudioSelect
              value={createLanguage}
              onChange={setCreateLanguage}
              label={labels.table.language}
              options={studioLanguages.map((language) => ({
                value: language,
                label: studioLanguageLabel(language, labels, locale),
              }))}
            />
            <label className="flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm">
              <span className="shrink-0 text-gray-600">{labels.questionCountLabel ?? labels.table.threshold}</span>
              <input
                value={createQuestionCount}
                onChange={(event) => setCreateQuestionCount(event.target.value.replace(/[^\d]/g, "").slice(0, 4))}
                inputMode="numeric"
                aria-label={labels.questionCountLabel ?? labels.table.threshold}
                className="w-16 bg-transparent text-right outline-none"
              />
            </label>
            <label className="flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm">
              <span className="shrink-0 text-gray-600">{labels.passMarkLabel ?? labels.table.threshold}</span>
              <input
                value={createPassMark}
                onChange={(event) => setCreatePassMark(event.target.value.replace(/[^\d]/g, "").slice(0, 3))}
                inputMode="numeric"
                aria-label={labels.passMarkLabel ?? labels.table.threshold}
                className="w-16 bg-transparent text-right outline-none"
              />
              <span aria-hidden>%</span>
            </label>
            <div className="md:col-span-2 xl:col-span-3">
              <AipifyAlert tone="info">
                {labels.questionCountHelp} {labels.bankSizeLabel ?? labels.table.modules}: 0
                {(() => {
                  const rules = validateAcademyExamRules({
                    questionCount: createQuestionCount,
                    passMark: createPassMark,
                  });
                  if (!rules.ok) return null;
                  return ` ${(labels.requiredCorrectLabel ?? "").replace(
                    "{count}",
                    String(academyRequiredCorrectCount(rules.rules.questionCount, rules.rules.passMark)),
                  )}`;
                })()}
              </AipifyAlert>
            </div>
            <button
              type="button"
              disabled={
                !newTitle.trim() ||
                busyId === "create_course" ||
                ((isPlatformPublisher || createKind === "certification" || createAudience !== "employees") &&
                  !createProductId) ||
                !validateAcademyExamRules({
                  questionCount: createQuestionCount,
                  passMark: createPassMark,
                }).ok
              }
              onClick={() => {
                const selected = (isCompanyPublisher ? companyProducts : platformProducts).find((product) =>
                  isCompanyPublisher ? product.productId === createProductId : product.academyKey === createProductId,
                );
                const rules = validateAcademyExamRules({
                  questionCount: createQuestionCount,
                  passMark: createPassMark,
                });
                if (!rules.ok) {
                  setCatalogNotice(labels.examRulesInvalid ?? labels.questionCountHelp ?? labels.youDecide);
                  setCatalogNoticeTone("error");
                  return;
                }
                void handleAction("create_course", {
                  title: newTitle.trim(),
                  certification_required: createKind === "certification",
                  learning_kind: createKind,
                  audience:
                    createAudience === "sellers"
                      ? "growth_partners"
                      : createAudience === "both"
                        ? "both"
                        : "customers",
                  language: createLanguage,
                  passing_threshold: rules.rules.passMark,
                  exam_question_count: rules.rules.questionCount,
                  ...(createCategoryId ? { category_id: createCategoryId } : {}),
                  ...(isCompanyPublisher
                    ? {
                        issuer_kind: "company",
                        ...(selected
                          ? { product_id: selected.productId, product_key: selected.academyKey }
                          : {}),
                      }
                    : {
                        issuer_kind: "platform",
                        ...(selected ? { product_key: selected.academyKey, product_id: selected.productId } : {}),
                      }),
                }).then(() => {
                  setNewTitle("");
                  setCreateQuestionCount("");
                  setCreatePassMark("");
                });
              }}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {labels.quickActions.createCourse}
            </button>
          </div>
          <p className="mt-2 text-xs text-gray-500">{labels.youDecide}</p>
        </section>
      ) : null}

      {tab === "overview" && Array.isArray(center.recommendations) && center.recommendations.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
            {labels.sections.recommendations}
          </h2>
          <div className="grid gap-2">
            {center.recommendations.map((r) => (
              <AipifyAlert key={r.key} tone="warning">
                {recommendationText(r.message_key, r.count)}
              </AipifyAlert>
            ))}
          </div>
        </section>
      ) : null}

      {tab === "participants" && !isPartner ? (
        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">{labels.sections.participants ?? labels.sections.analytics}</h2>
          {labels.participantsHelp ? <p className="mt-2 text-sm text-gray-600">{labels.participantsHelp}</p> : null}
          {analytics && !isCompanyPublisher ? (
            <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <OverviewCard label={labels.analytics.completionRate} value={formatStudioPercent(analytics.completion_rate, locale, labels.numericUnverified ?? labels.youDecide)} />
              <OverviewCard label={labels.analytics.passRate} value={formatStudioPercent(analytics.pass_rate, locale, labels.numericUnverified ?? labels.youDecide)} />
              <OverviewCard label={labels.analytics.averageScore} value={analytics.average_score} />
              <OverviewCard label={labels.analytics.dropOffRate} value={formatStudioPercent(analytics.module_drop_off_rate, locale, labels.numericUnverified ?? labels.youDecide)} />
              <OverviewCard label={labels.analytics.retraining} value={analytics.retraining_opportunities} />
            </dl>
          ) : null}
          {participantsUnavailable ? (
            <div className="mt-4">
              <AipifyAlert tone="warning">
                {labels.participantsUnavailable ?? labels.participantsEmpty ?? labels.emptyState}
              </AipifyAlert>
            </div>
          ) : participants.length === 0 ? (
            <p className="mt-4 text-sm text-gray-600">{labels.participantsEmpty ?? labels.emptyState}</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-500">
                    <th className="px-2 py-2">{labels.participantsName ?? labels.table.title}</th>
                    <th className="px-2 py-2">{labels.participantsCourse ?? labels.sections.courses}</th>
                    <th className="px-2 py-2">{labels.participantsStatus ?? labels.table.status}</th>
                    <th className="px-2 py-2">{labels.participantsProgress ?? labels.table.threshold}</th>
                    <th className="px-2 py-2">{labels.participantsLesson ?? labels.sections.modules}</th>
                  </tr>
                </thead>
                <tbody>
                  {participants.map((row) => (
                    <tr key={`${row.course_id}-${row.learner_name}-${row.status}-${row.progress_pct}`} className="border-b border-gray-50">
                      <td className="px-2 py-2 text-gray-900">{row.learner_name}</td>
                      <td className="px-2 py-2 text-gray-700">{row.course_title}</td>
                      <td className="px-2 py-2 text-gray-700">
                        {labels.progressStatuses?.[row.status] ??
                          labels.certStatuses[row.status as keyof typeof labels.certStatuses] ??
                          row.status}
                      </td>
                      <td className="px-2 py-2 text-gray-700">{formatStudioPercent(row.progress_pct, locale, labels.numericUnverified ?? labels.youDecide)}</td>
                      <td className="px-2 py-2 text-gray-700">{row.last_module_order ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {tab === "courses" ? (
      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">{labels.sections.courses}</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          <input
            value={courseQuery}
            onChange={(event) => setCourseQuery(event.target.value)}
            placeholder={labels.searchCourses ?? labels.table.title}
            className="min-w-[200px] flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
          <AcademyStudioSelect
            value={courseStatusFilter}
            onChange={setCourseStatusFilter}
            label={labels.table.status}
            options={[
              { value: "all", label: labels.filterAllStatuses ?? labels.table.status },
              { value: "draft", label: labels.courseStatuses.draft },
              { value: "published", label: labels.courseStatuses.published },
              { value: "archived", label: labels.courseStatuses.archived },
            ]}
          />
        </div>
        {visibleCourses.length === 0 ? (
          courseQuery.trim() || courseStatusFilter !== "all" ? (
            <p className="mt-4 text-sm text-gray-600">{labels.coursesEmptySearch ?? labels.emptyState}</p>
          ) : (
          <PlatformEmptyState
            title={labels.emptyStateTitle ?? labels.emptyState}
            message={labels.emptyStateDescription ?? labels.emptyState}
            primaryAction={{
              label: labels.createFirstProgram ?? labels.quickActions.createCourse,
              onClick: () => document.getElementById("academy-create-course")?.scrollIntoView(),
            }}
            secondaryAction={{
              label: labels.viewDocumentation ?? labels.back,
              href: "/app/settings/employee-knowledge",
            }}
            className="mt-4"
          />
          )
        ) : (
          <ul className="mt-4 space-y-4">
            {visibleCourses.map((course) => (
              <CourseRow
                key={course.id}
                course={course}
                labels={labels}
                canPublish={canPublish}
                isCompanyPublisher={isCompanyPublisher}
                isSuper={isSuper}
                isPartner={isPartner}
                busyId={busyId}
                onAction={handleAction}
                companyProducts={isCompanyPublisher ? companyProducts : platformProducts}
                selectedProductId={productByCourse[course.id] ?? ""}
                onSelectProduct={(productId) =>
                  setProductByCourse((current) => ({ ...current, [course.id]: productId }))
                }
                categories={categories}
                selectedCategoryId={categoryByCourse[course.id] ?? course.category_id ?? ""}
                onSelectCategory={(categoryId) =>
                  setCategoryByCourse((current) => ({ ...current, [course.id]: categoryId }))
                }
                locale={locale}
                languages={studioLanguages}
                surface={surface}
                onCenter={(next) => setCenter(parseAcademyStudioCenter(next))}
                onNotice={(notice, tone = "success") => {
                  setCatalogNotice(notice);
                  setCatalogNoticeTone(tone);
                }}
                editing={editingCourseId === course.id}
                editTitle={editTitle}
                editDescription={editDescription}
                editLanguage={editLanguage}
                onStartEdit={() => {
                  setEditingCourseId(course.id);
                  setEditTitle(course.title);
                  setEditDescription(course.description);
                  setEditLanguage(course.language);
                }}
                onEditTitle={setEditTitle}
                onEditDescription={setEditDescription}
                onEditLanguage={setEditLanguage}
                onPreview={() => setPreviewCourseId(course.id)}
              />
            ))}
          </ul>
        )}
        {previewCourse ? (
          <div className="mt-6 rounded-2xl border border-gray-200 bg-gray-50 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  {labels.previewCourse ?? labels.sections.courses}
                </p>
                <h3 className="mt-1 text-lg font-semibold text-gray-900">{previewCourse.title}</h3>
                <p className="mt-2 text-sm text-gray-700">{previewCourse.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewCourseId(null)}
                className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
              >
                {labels.back}
              </button>
            </div>
            {previewCourse.modules.length > 0 ? (
              <ol className="mt-4 space-y-2">
                {previewCourse.modules
                  .slice()
                  .sort((a, b) => a.module_order - b.module_order)
                  .map((module) => (
                    <li key={module.id} className="rounded-lg border border-gray-100 bg-white px-3 py-2 text-sm">
                      <p className="font-medium text-gray-900">
                        {module.module_order}. {module.title}
                      </p>
                      <AcademyModuleContentView
                        content={module.content}
                        emptyLabel={labels.chaptersEmpty ?? labels.materialsHelp ?? labels.youDecide}
                      />
                    </li>
                  ))}
              </ol>
            ) : (
              <div className="mt-4">
                <AipifyAlert tone="info">{labels.chaptersEmpty ?? labels.materialsHelp ?? labels.youDecide}</AipifyAlert>
              </div>
            )}
          </div>
        ) : null}
      </section>
      ) : null}

      {tab === "certificates" ? (
        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">{labels.sections.certificates ?? labels.sections.assessments}</h2>
          <p className="mt-2 text-sm text-gray-600">{labels.certificatesHelp ?? labels.principle}</p>
          {certificatesUnavailable ? (
            <div className="mt-4">
              <AipifyAlert tone="warning">{labels.certificatesUnavailable ?? labels.emptyState}</AipifyAlert>
            </div>
          ) : certificates.length === 0 ? (
            <p className="mt-4 text-sm text-gray-600">{labels.certificatesEmpty ?? labels.emptyState}</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-500">
                    <th className="px-2 py-2">{labels.certificatesLearner ?? labels.participantsName ?? labels.table.title}</th>
                    <th className="px-2 py-2">{labels.certificatesCourse ?? labels.sections.courses}</th>
                    <th className="px-2 py-2">{labels.certificatesStatus ?? labels.table.status}</th>
                    <th className="px-2 py-2">{labels.certificatesScore ?? labels.table.threshold}</th>
                    <th className="px-2 py-2">{labels.certificatesIssued ?? labels.table.status}</th>
                  </tr>
                </thead>
                <tbody>
                  {certificates.map((row) => (
                    <tr key={row.id} className="border-b border-gray-50">
                      <td className="px-2 py-2 text-gray-900">{row.learner_name}</td>
                      <td className="px-2 py-2 text-gray-700">{certificateCourseTitle(row, locale)}</td>
                      <td className="px-2 py-2 text-gray-700">{certificateStatusLabel(row.status, labels)}</td>
                      <td className="px-2 py-2 text-gray-700">{row.score == null ? "" : row.score}</td>
                      <td className="px-2 py-2 text-gray-700">{formatStudioDate(row.issued_at, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Link
            href={surface === "platform" ? "/platform/sellers/academy" : "/app/academy?tab=certificates"}
            className="mt-4 inline-flex text-sm font-medium text-[#7C3AED]"
          >
            {labels.openCertificates ?? labels.sections.certificates}
          </Link>
        </section>
      ) : null}

      {tab === "materials" ? (
        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">{labels.sections.materials ?? labels.sections.modules}</h2>
          <p className="mt-2 text-sm text-gray-600">{labels.materialsHelp ?? labels.youDecide}</p>
          {(() => {
            const rows = (center?.courses ?? []).flatMap((course) =>
              course.modules.flatMap((module) => {
                const content = parseAcademyModuleContent(module.content);
                const assets = [
                  ...content.files.map((item) => ({ ...item, kind: "file" as const })),
                  ...content.links.map((item) => ({ ...item, kind: "link" as const })),
                ];
                if (content.image_url) {
                  assets.push({
                    label: content.image_alt || content.image_caption || module.title,
                    href: content.image_url,
                    kind: "file" as const,
                  });
                }
                if (content.video_url) {
                  assets.push({
                    label: content.video_caption || module.title,
                    href: content.video_url,
                    kind: "link" as const,
                  });
                }
                return assets.map((asset) => ({
                  courseTitle: course.title,
                  chapterTitle: module.title,
                  ...asset,
                }));
              }),
            );
            if (rows.length === 0) {
              return <p className="mt-4 text-sm text-gray-600">{labels.materialsEmpty ?? labels.chaptersEmpty ?? labels.emptyState}</p>;
            }
            return (
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-500">
                      <th className="px-2 py-2">{labels.materialsCourse ?? labels.sections.courses}</th>
                      <th className="px-2 py-2">{labels.materialsChapter ?? labels.sections.modules}</th>
                      <th className="px-2 py-2">{labels.materialsFiles ?? labels.sections.materials}</th>
                      <th className="px-2 py-2">{labels.materialsLinks ?? labels.chapterLinkUrl ?? labels.table.actions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={`${row.courseTitle}-${row.chapterTitle}-${row.href}`} className="border-b border-gray-50">
                        <td className="px-2 py-2 text-gray-900">{row.courseTitle}</td>
                        <td className="px-2 py-2 text-gray-700">{row.chapterTitle}</td>
                        <td className="px-2 py-2 text-gray-700">
                          {row.kind === "file" ? (
                            <a href={row.href} className="font-medium text-[#7C3AED]" rel="noreferrer" target="_blank">
                              {row.label}
                            </a>
                          ) : null}
                        </td>
                        <td className="px-2 py-2 text-gray-700">
                          {row.kind === "link" ? (
                            <a href={row.href} className="font-medium text-[#7C3AED]" rel="noreferrer" target="_blank">
                              {row.label}
                            </a>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </section>
      ) : null}

      {tab === "settings" ? (
        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">{labels.sections.settings ?? labels.sections.workflow}</h2>
          <p className="mt-2 text-sm text-gray-600">{labels.settingsHelp ?? labels.principle}</p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <OverviewCard
              label={labels.settingsPassingThreshold ?? labels.table.threshold}
              value={formatStudioPercent(center?.default_passing_threshold, locale, labels.numericUnverified ?? labels.youDecide)}
            />
            <OverviewCard
              label={labels.settingsCertificationCourses ?? labels.courseTypes?.certification ?? labels.sections.courses}
              value={(center?.courses ?? []).filter((course) => course.certification_required).length}
            />
          </dl>
          <p className="mt-4 text-sm text-gray-700">
            {(labels.settingsLanguages ?? labels.table.language)}:{" "}
            {(center?.supported_languages ?? studioLanguages)
              .map((code) => labels.languages[code] ?? code)
              .join(", ")}
          </p>
          {(center?.workflow ?? []).length > 0 ? (
            <ol className="mt-4 space-y-1 text-sm text-gray-700">
              {(center?.workflow ?? []).map((step) => (
                <li key={step.step}>
                  {step.order}. {labels.workflowSteps[step.step] ?? step.step}
                </li>
              ))}
            </ol>
          ) : null}
          {isCompanyPublisher ? (
            <div className="mt-4">
              <p className="text-sm text-gray-700">
                {issuerReadiness?.ready
                  ? labels.settingsIssuerReady ?? labels.issuerReadiness?.title
                  : labels.settingsIssuerIncomplete ?? labels.issuerReadiness?.body}
              </p>
              <Link href="/app/profile?tab=company" className="mt-3 inline-flex text-sm font-medium text-[#7C3AED]">
                {labels.issuerReadiness?.openCompanyProfile ?? labels.back}
              </Link>
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === "overview" && isSuper && center.video_production_readiness ? (
        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">{labels.sections.production}</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-sm">
            {Object.entries(center.video_production_readiness).map(([key, value]) => (
              <li key={key} className="rounded-lg border border-gray-100 px-3 py-2 capitalize">
                {key.replace(/_/g, " ")}: <span className="font-medium">{value}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {exportPreview ? (
        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">{labels.export.fiverrTitle}</h2>
          <p className="mt-1 text-sm text-gray-600">{labels.export.fiverrHint}</p>
          <pre className="mt-3 max-h-96 overflow-auto rounded-lg bg-gray-50 p-4 text-xs">{exportPreview}</pre>
        </section>
      ) : null}

      {tab === "overview" && !isPartner && !isCompanyPublisher && (center.audit ?? []).length > 0 ? (
        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">{labels.sections.audit}</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {(center.audit ?? []).map((entry) => (
              <li key={entry.id} className="rounded-lg border border-gray-100 px-3 py-2">
                <span className="text-gray-800">{entry.summary}</span>
                <span className="mt-1 block text-xs text-gray-500">
                  {new Date(entry.created_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function CourseRow({
  course,
  labels,
  canPublish,
  isCompanyPublisher,
  isSuper,
  isPartner,
  busyId,
  onAction,
  companyProducts,
  selectedProductId,
  onSelectProduct,
  categories,
  selectedCategoryId,
  onSelectCategory,
  locale,
  languages,
  surface,
  onCenter,
  onNotice,
  editing,
  editTitle,
  editDescription,
  editLanguage,
  onStartEdit,
  onEditTitle,
  onEditDescription,
  onEditLanguage,
  onPreview,
}: {
  course: AcademyCourse;
  labels: AcademyStudioLabels;
  canPublish: boolean;
  isCompanyPublisher: boolean;
  isSuper: boolean;
  isPartner: boolean;
  busyId: string | null;
  onAction: (action: string, payload: Record<string, unknown>) => Promise<void>;
  companyProducts: CompanyCourseProductFamily[];
  selectedProductId: string;
  onSelectProduct: (productId: string) => void;
  categories: StudioCategory[];
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
  locale: string;
  languages: string[];
  surface: AcademySurface;
  onCenter: (center: unknown) => void;
  onNotice: (notice: string, tone?: StudioNoticeTone) => void;
  editing: boolean;
  editTitle: string;
  editDescription: string;
  editLanguage: string;
  onStartEdit: () => void;
  onEditTitle: (value: string) => void;
  onEditDescription: (value: string) => void;
  onEditLanguage: (value: string) => void;
  onPreview: () => void;
}) {
  const [translationTarget, setTranslationTarget] = useState("");
  const [editPassMark, setEditPassMark] = useState(
    Number.isFinite(course.passing_threshold) ? String(course.passing_threshold) : "",
  );
  const [editQuestionCount, setEditQuestionCount] = useState(
    typeof course.exam_question_count === "number" && Number.isFinite(course.exam_question_count)
      ? String(course.exam_question_count)
      : "",
  );
  useEffect(() => {
    if (!editing) return;
    setEditPassMark(Number.isFinite(course.passing_threshold) ? String(course.passing_threshold) : "");
    setEditQuestionCount(
      typeof course.exam_question_count === "number" && Number.isFinite(course.exam_question_count)
        ? String(course.exam_question_count)
        : "",
    );
  }, [course.exam_question_count, course.passing_threshold, editing]);
  const [translationBusy, setTranslationBusy] = useState(false);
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

  return (
    <li className="rounded-xl border border-gray-100 px-4 py-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-gray-900">
              {course.product_key && isAcademyProductId(course.product_key)
                ? academyCourseDisplayTitle(course.product_key, locale)
                : course.title}
            </span>
            <Pill label={labels.courseStatuses[course.status]} className={STATUS_BADGES[course.status]} />
            <Pill label={labels.difficulties[course.difficulty]} className={DIFFICULTY_BADGES[course.difficulty]} />
          </div>
          {editing ? (
            <div className="mt-3 space-y-2">
              <input
                value={editTitle}
                onChange={(event) => onEditTitle(event.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
              />
              <textarea
                value={editDescription}
                onChange={(event) => onEditDescription(event.target.value)}
                placeholder={labels.descriptionLabel ?? labels.table.title}
                className="min-h-[80px] w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
              />
              <AcademyStudioSelect
                value={editLanguage}
                onChange={onEditLanguage}
                label={labels.table.language}
                options={languages.map((language) => ({
                  value: language,
                  label: studioLanguageLabel(language, labels, locale),
                }))}
              />
              <label className="flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm">
                <span className="shrink-0 text-gray-600">{labels.questionCountLabel ?? labels.table.threshold}</span>
                <input
                  value={editQuestionCount}
                  onChange={(event) => setEditQuestionCount(event.target.value.replace(/[^\d]/g, "").slice(0, 4))}
                  inputMode="numeric"
                  aria-label={labels.questionCountLabel ?? labels.table.threshold}
                  className="w-16 bg-transparent text-right outline-none"
                />
              </label>
              <label className="flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm">
                <span className="shrink-0 text-gray-600">{labels.passMarkLabel ?? labels.table.threshold}</span>
                <input
                  value={editPassMark}
                  onChange={(event) => setEditPassMark(event.target.value.replace(/[^\d]/g, "").slice(0, 3))}
                  inputMode="numeric"
                  aria-label={labels.passMarkLabel ?? labels.table.threshold}
                  className="w-16 bg-transparent text-right outline-none"
                />
                <span aria-hidden>%</span>
              </label>
              <p className="text-xs text-gray-500">
                {labels.bankSizeLabel ?? labels.table.modules}: {course.questions.length}
                {(() => {
                  const rules = validateAcademyExamRules({
                    questionCount: editQuestionCount,
                    passMark: editPassMark,
                  });
                  if (!rules.ok) return "";
                  return ` · ${(labels.requiredCorrectLabel ?? "").replace(
                    "{count}",
                    String(academyRequiredCorrectCount(rules.rules.questionCount, rules.rules.passMark)),
                  )}`;
                })()}
              </p>
            </div>
          ) : course.description ? (
            <p className="mt-2 text-gray-600">{course.description}</p>
          ) : null}
          {course.objective ? <p className="mt-1 text-xs text-indigo-800">{course.objective}</p> : null}
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-gray-500">
            <span>{labels.table.audience}: {labels.audiences[course.audience]}</span>
            <span>{labels.table.language}: {studioLanguageLabel(course.language, labels, locale)}</span>
            <span>{labels.table.duration}: {course.estimated_duration_minutes} min</span>
            <span>{labels.table.threshold}: {formatStudioPercent(course.passing_threshold, locale, labels.numericUnverified ?? labels.youDecide)}</span>
            <span>
              {labels.questionCountLabel ?? labels.table.threshold}:{" "}
              {typeof course.exam_question_count === "number" && Number.isFinite(course.exam_question_count)
                ? course.exam_question_count
                : labels.numericUnverified ?? labels.youDecide}
            </span>
            <span>
              {labels.bankSizeLabel ?? labels.table.modules}: {course.questions.length}
            </span>
            <span>{labels.table.modules}: {course.modules.length}</span>
          </div>
          {canPublish && course.status !== "archived" ? (
            <>
              <AcademyStudioModuleEditor
                course={course}
                labels={labels}
                surface={surface}
                busy={busyId === course.id}
                onCenter={onCenter}
                onNotice={onNotice}
              />
              <AcademyStudioQuestionEditor
                course={course}
                labels={labels}
                surface={surface}
                busy={busyId === course.id}
                onCenter={onCenter}
                onNotice={onNotice}
              />
            </>
          ) : course.modules.length > 0 ? (
            <ul className="mt-3 space-y-1 border-t border-gray-100 pt-3">
              {course.modules.map((m) => (
                <li key={m.id} className="text-xs text-gray-700">
                  {m.module_order}. {m.title} — {labels.moduleTypes[m.module_type]}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          {isPartner ? (
            <button
              type="button"
              disabled={busyId === course.id}
              onClick={() => void onAction("start_course", { course_id: course.id })}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              {labels.quickActions.startCourse}
            </button>
          ) : null}
          {canPublish ? (
            <>
              <button
                type="button"
                onClick={onPreview}
                className="text-xs font-medium text-indigo-700 hover:text-indigo-900"
              >
                {labels.previewCourse ?? labels.quickActions.startCourse}
              </button>
              {editing ? (
                <button
                  type="button"
                  disabled={
                    busyId === course.id ||
                    !editTitle.trim() ||
                    !validateAcademyExamRules({
                      questionCount: editQuestionCount,
                      passMark: editPassMark,
                    }).ok
                  }
                  onClick={() => {
                    const rules = validateAcademyExamRules({
                      questionCount: editQuestionCount,
                      passMark: editPassMark,
                    });
                    if (!rules.ok) {
                      onNotice(labels.examRulesInvalid ?? labels.youDecide, "error");
                      return;
                    }
                    void onAction("update_course", {
                      course_id: course.id,
                      title: editTitle.trim(),
                      description: editDescription,
                      language: editLanguage,
                      passing_threshold: rules.rules.passMark,
                      exam_question_count: rules.rules.questionCount,
                      ...(selectedCategoryId ? { category_id: selectedCategoryId } : {}),
                      ...(course.certification_required && selectedProductId
                        ? isCompanyPublisher
                          ? { product_id: selectedProductId, issuer_kind: "company" }
                          : { product_key: selectedProductId, issuer_kind: "platform" }
                        : {}),
                    });
                  }}
                  className="text-xs font-medium text-indigo-700 hover:text-indigo-900 disabled:opacity-50"
                >
                  {labels.saveCourse ?? labels.quickActions.createCourse}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyId === course.id}
                  onClick={onStartEdit}
                  className="text-xs font-medium text-indigo-700 hover:text-indigo-900"
                >
                  {labels.editCourse ?? labels.quickActions.createCourse}
                </button>
              )}
              {canPublish && course.status !== "archived" && categories.length > 0 ? (
                <label className="flex flex-col gap-1 text-xs text-gray-700">
                  <span>{labels.sections.categories ?? labels.table.title}</span>
                  <AcademyStudioSelect
                    value={selectedCategoryId}
                    onChange={(nextCategoryId) => {
                      onSelectCategory(nextCategoryId);
                      if (nextCategoryId) {
                        void onAction("update_course", {
                          course_id: course.id,
                          title: course.title,
                          description: course.description,
                          category_id: nextCategoryId,
                        });
                      }
                    }}
                    label={labels.sections.categories ?? labels.table.title}
                    placeholder={labels.sections.categories ?? labels.table.title}
                    options={[
                      { value: "", label: labels.sections.categories ?? labels.table.title },
                      ...categories.map((category) => ({ value: category.id, label: category.title })),
                    ]}
                  />
                </label>
              ) : null}
              {canPublish && course.certification_required && (editing || course.status !== "published") ? (
                <label className="flex flex-col gap-1 text-xs text-gray-700">
                  <span>{labels.selectProduct ?? labels.issuerReadiness?.selectProductFamily}</span>
                  {companyProducts.length === 0 ? (
                    <span>{labels.noProductsForCourse ?? labels.issuerReadiness?.noPublishedProducts}</span>
                  ) : (
                    <AcademyStudioSelect
                      value={selectedProductId}
                      onChange={onSelectProduct}
                      label={labels.selectProduct ?? labels.issuerReadiness?.selectProductFamily ?? labels.table.title}
                      placeholder={labels.selectProduct ?? labels.issuerReadiness?.selectProductFamily}
                      options={companyProducts.map((product) => ({
                        value: isCompanyPublisher ? product.productId : product.academyKey,
                        label: product.productName,
                      }))}
                    />
                  )}
                </label>
              ) : null}
              {course.status !== "published" && course.status !== "archived" ? (
                <button
                  type="button"
                  disabled={
                    busyId === course.id ||
                    (course.certification_required && !selectedProductId) ||
                    (categories.length > 0 && !selectedCategoryId) ||
                    (typeof course.exam_question_count === "number" &&
                      course.questions.length < course.exam_question_count)
                  }
                  onClick={() => void onAction("publish_course", publishPayload)}
                  className="text-xs font-medium text-green-700 hover:text-green-900 disabled:opacity-50"
                >
                  {labels.quickActions.publishCourse}
                </button>
              ) : null}
              {course.status === "published" ? (
                <button
                  type="button"
                  disabled={busyId === course.id}
                  onClick={() =>
                    void onAction("unpublish_course", {
                      course_id: course.id,
                      published: false,
                    })
                  }
                  className="text-xs font-medium text-amber-800 hover:text-amber-950 disabled:opacity-50"
                >
                  {labels.unpublishCourse ?? labels.quickActions.publishCourse}
                </button>
              ) : null}
              {course.status !== "archived" ? (
                <button
                  type="button"
                  disabled={busyId === course.id}
                  onClick={() =>
                    void onAction("archive_course", {
                      course_id: course.id,
                    })
                  }
                  className="text-xs font-medium text-gray-700 hover:text-gray-900 disabled:opacity-50"
                >
                  {labels.archiveCourse ?? labels.archiveCategory ?? labels.unpublishCourse}
                </button>
              ) : null}
              {languages.filter((language) => language !== course.language).length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  <AcademyStudioSelect
                    value={translationTarget}
                    onChange={setTranslationTarget}
                    label={labels.prepareLanguageVersion ?? labels.table.language}
                    placeholder={labels.prepareLanguageVersion ?? labels.table.language}
                    options={languages
                      .filter((language) => language !== course.language)
                      .map((language) => ({
                        value: language,
                        label: studioLanguageLabel(language, labels, locale),
                      }))}
                  />
                  <button
                    type="button"
                    disabled={!translationTarget || translationBusy || busyId === course.id}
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
                          onNotice(
                            `${ready} ${labels.translationReviewRequired ?? ""}`.trim(),
                            "info",
                          );
                        } finally {
                          setTranslationBusy(false);
                        }
                      })();
                    }}
                    className="text-xs font-medium text-indigo-700 hover:text-indigo-900 disabled:opacity-50"
                  >
                    {labels.prepareLanguageVersion ?? labels.table.language}
                  </button>
                </div>
              ) : null}
              {isSuper ? (
                <button
                  type="button"
                  disabled={busyId === course.id}
                  onClick={() => void onAction("export_fiverr_package", { course_id: course.id })}
                  className="text-xs font-medium text-gray-700 hover:text-gray-900"
                >
                  {labels.quickActions.exportFiverr}
                </button>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </li>
  );
}
