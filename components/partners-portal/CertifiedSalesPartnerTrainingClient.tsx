"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  Share2,
} from "lucide-react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";
import { sanitizeSellerAcademyReturnTo } from "@/lib/certified-sales-partner/academy/seller-academy-journey";
import {
  CSP_CERTIFICATE_VERIFY_PATH_PREFIX,
  deriveCspCertificateId,
} from "@/lib/certified-sales-partner/academy/certificate";
import {
  CertifiedSalesPartnerExamPanel,
  type CspExamLabels,
  type CspExamPhase,
} from "@/components/partners-portal/CertifiedSalesPartnerExamPanel";
import {
  CertifiedSalesPartnerLessonsPanel,
  type CspLessonsLabels,
} from "@/components/partners-portal/CertifiedSalesPartnerLessonsPanel";
import { useCspPortal } from "@/components/partners-portal/CspPortalSessionProvider";
import {
  buildAcademyProductPresentation,
  fillAcademyTemplate,
  isAcademyCertificateProductKey,
  isAcademyProductTab,
  type CspAcademyProductId,
} from "@/lib/certified-sales-partner/academy";
import { type EligibleAcademyCourse } from "@/lib/certified-sales-partner/academy/eligible-academy-catalog";
import { resolveAcademyCatalogTitle } from "@/lib/certified-sales-partner/academy/product-labels";
import {
  academyHubPassedPendingApproval,
  resolveAcademyHubNextAction,
} from "@/lib/certified-sales-partner/academy/hub-next-action";

export type CspAcademyHubLabels = {
  productTabsLabel: string;
  kompisWeb: string;
  kompisBedrift: string;
  salesPartner: string;
  officialCertification: string;
  practiceMode: string;
  /** Portal-first hero */
  brandEyebrow: string;
  heroTitle: string;
  heroBody: string;
  tagline: string;
  certificationsMetric: string;
  coursesMetric: string;
  completedMetric: string;
  tabAll: string;
  tabMine: string;
  tabCertificates: string;
  sectionTitle: string;
  statusCertified: string;
  statusAvailable: string;
  chaptersLabel: string;
  examQuestionsLabel: string;
  startCourse: string;
  continueCourse: string;
  openCourse: string;
  viewCertificate: string;
  downloadCertificate: string;
  shareCertificate: string;
  verifyCertificate: string;
  issuerLabel: string;
  aipifyIssuerName: string;
  /** Shown when course content is not yet available in APP for a Core-published course. */
  contentUnavailableBody: string;
  statusInProgress: string;
  emptyMineTitle: string;
  emptyMineBody: string;
  emptyCertificatesTitle: string;
  emptyCertificatesBody: string;
  nextCertificationCta: string;
  shareCopied: string;
  certificatesTitle: string;
  certificatesBody: string;
  helpTitle: string;
  helpBody: string;
  backToHub: string;
  kompisWebBlurb: string;
  kompisBedriftBlurb: string;
  salesPartnerBlurb: string;
  welcomeTitle: string;
  continueWhereLeft: string;
  askKompis: string;
  kompisPrompt: string;
  returnToSeller: string;
  pendingApplication: string;
  approvedNeedCert: string;
  passedPendingApproval: string;
  certifiedSalesPendingAccess: string;
  certifiedForProduct: string;
  readyToSell: string;
  catalogUnavailable: string;
  catalogRetry: string;
  catalogEmptyAuthorized: string;
};

const COURSE_ART: Record<CspAcademyProductId, string> = {
  kompis_web: "/brand/academy/kompis_web.svg",
  kompis_bedrift: "/brand/academy/kompis_bedrift.svg",
  sales_partner: "/brand/academy/sales_partner.svg",
};

export function CertifiedSalesPartnerTrainingClient({
  locale,
  lessonsLabels,
  examLabels,
  hubLabels,
  initialProduct,
  returnTo,
}: {
  locale: string;
  lessonsLabels: CspLessonsLabels;
  examLabels: CspExamLabels;
  hubLabels: CspAcademyHubLabels;
  /** Deep-link into a course (product CTA). Hub remains the default entry. */
  initialProduct?: string | null;
  /** Safe internal return after course/exam. */
  returnTo?: string | null;
}) {
  const safeReturnTo = sanitizeSellerAcademyReturnTo(returnTo);
  const portal = useCspPortal();
  const [examPhase, setExamPhase] = useState<CspExamPhase>("idle");
  const [examMode, setExamMode] = useState<"practice" | "certification">("certification");
  const [hubTab, setHubTab] = useState<"all" | "mine" | "certificates">("all");
  /** hub = catalog · course = lesson player only · quiz = dedicated practice/exam view */
  const [view, setView] = useState<"hub" | "course" | "quiz">(initialProduct ? "course" : "hub");
  const [product, setProduct] = useState<string>(initialProduct ?? "kompis_web");
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [catalogCourses, setCatalogCourses] = useState<EligibleAcademyCourse[] | null>(null);
  const [catalogError, setCatalogError] = useState(false);
  const [catalogReload, setCatalogReload] = useState(0);
  const [certificatePartnerId, setCertificatePartnerId] = useState<string | null>(null);
  const [certificatePartnerStatus, setCertificatePartnerStatus] = useState<string | null>(null);
  const [salesRightsGranted, setSalesRightsGranted] = useState(false);
  const [certificateStatusByKey, setCertificateStatusByKey] = useState<Record<string, string>>({});
  const examActive =
    view === "quiz" &&
    examMode === "certification" &&
    (examPhase === "starting" || examPhase === "in_progress" || examPhase === "submitting");

  const catalogLoading = catalogCourses === null && !catalogError;
  const hubCourses = catalogError || catalogLoading ? [] : (catalogCourses ?? []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/certified-sales-partner/academy/courses?locale=${encodeURIComponent(locale)}`,
          { credentials: "same-origin" },
        );
        const data = (await res.json().catch(() => ({}))) as {
          courses?: EligibleAcademyCourse[];
          ready?: boolean;
          error?: string | null;
          using_fallback?: boolean;
        };
        if (cancelled) return;
        if (!res.ok || data.ready === false || data.error) {
          setCatalogError(true);
          setCatalogCourses([]);
          return;
        }
        if (Array.isArray(data.courses)) {
          setCatalogError(false);
          setCatalogCourses(data.courses);
        } else {
          setCatalogError(true);
          setCatalogCourses([]);
        }
      } catch {
        if (!cancelled) {
          setCatalogError(true);
          setCatalogCourses([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locale, catalogReload]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/certified-sales-partner/academy/certificates?locale=${encodeURIComponent(locale)}`,
          { credentials: "same-origin" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          partnerId?: string;
          partnerStatus?: string;
          salesRightsGranted?: boolean;
          certificates?: { productKey?: string; status?: string }[];
        };
        if (cancelled) return;
        if (typeof data.partnerId === "string") setCertificatePartnerId(data.partnerId);
        if (typeof data.partnerStatus === "string") setCertificatePartnerStatus(data.partnerStatus);
        setSalesRightsGranted(data.salesRightsGranted === true);
        const next: Record<string, string> = {};
        for (const row of data.certificates ?? []) {
          if (row.productKey && row.status) next[row.productKey] = row.status;
        }
        setCertificateStatusByKey(next);
      } catch {
        // Hub still uses portal overview when the certificate list is unavailable.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locale]);

  const presentation = useMemo(() => {
    const base = isAcademyProductTab(product)
      ? buildAcademyProductPresentation(product, locale)
      : {
          productId: "kompis_web" as CspAcademyProductId,
          productName: product,
          questionsPerAttempt: 0,
          passScorePct: Number.NaN,
          passCorrect: 0,
          certificationLive: true,
          practiceAllowed: true,
          lessons: [],
        };
    const catalogCourse = hubCourses.find((course) => course.productKey === product);
    if (
      catalogCourse &&
      catalogCourse.examQuestionCount > 0 &&
      Number.isFinite(catalogCourse.passScorePct)
    ) {
      return {
        ...base,
        questionsPerAttempt: catalogCourse.examQuestionCount,
        passScorePct: catalogCourse.passScorePct,
        passCorrect: catalogCourse.passCorrect,
      };
    }
    return base;
  }, [hubCourses, locale, product]);

  const activeCourse = useMemo(
    () => hubCourses.find((c) => c.productKey === product) ?? null,
    [hubCourses, product],
  );

  const productCert = useMemo(() => {
    const rows = portal?.overview.certifications ?? [];
    const fromCerts = rows.find((c) => c.productKey === product) ?? null;
    if (fromCerts) return fromCerts;
    if (certificateStatusByKey[product] === "passed") {
      return {
        productId: null,
        productKey: product,
        status: "passed",
        score: null,
        passedAt: null,
      };
    }
    const productRow = portal?.overview.products.find((p) => p.productKey === product);
    if (productRow?.certificationStatus === "passed") {
      return {
        productId: productRow.id,
        productKey: product,
        status: "passed",
        score: null,
        passedAt: null,
      };
    }
    return null;
  }, [portal, product, certificateStatusByKey]);

  const alreadyPassed = productCert?.status === "passed";
  const heroValues = {
    product: presentation.productName,
    total: presentation.questionsPerAttempt,
    passCorrect: presentation.passCorrect,
    pass: presentation.passScorePct,
    chapters: presentation.lessons.length,
  };

  const passedCount = hubCourses.filter((course) => {
    const status = certificationStatusForKey(course.productKey);
    return status === "passed";
  }).length;
  const courseCount = hubCourses.length;
  const completedPct =
    courseCount === 0 ? 0 : Math.round((passedCount / courseCount) * 100);
  const hubNextAction = resolveAcademyHubNextAction({
    partnerStatus: certificatePartnerStatus,
    passedCount,
    salesRightsGranted,
  });

  function certificationStatusForKey(productKey: string): string | null {
    const cert = portal?.overview.certifications.find((c) => c.productKey === productKey);
    const row = portal?.overview.products.find((p) => p.productKey === productKey);
    return cert?.status ?? row?.certificationStatus ?? certificateStatusByKey[productKey] ?? null;
  }

  function openCourse(id: string) {
    setProduct(id);
    setExamPhase("idle");
    setView("course");
  }

  function openQuiz(mode: "practice" | "certification") {
    setExamMode(mode);
    setExamPhase("idle");
    setView("quiz");
  }

  function returnToCourseFromQuiz() {
    setExamPhase("idle");
    setExamMode("certification");
    setView("course");
  }

  function isPassedKey(productKey: string): boolean {
    return certificationStatusForKey(productKey) === "passed";
  }

  function isEngagedKey(productKey: string): boolean {
    const status = certificationStatusForKey(productKey);
    return status === "in_progress" || status === "passed" || status === "expired" || status === "revoked";
  }

  const visibleHubCourses = hubCourses.filter((course) => {
    if (hubTab === "all") return true;
    if (hubTab === "mine") return isEngagedKey(course.productKey);
    if (hubTab === "certificates") return isPassedKey(course.productKey);
    return true;
  });

  const partnerId = portal?.overview.partnerId ?? certificatePartnerId;

  async function copyVerifyLink(productKey: string) {
    if (!partnerId || !isAcademyCertificateProductKey(productKey)) return;
    const id = deriveCspCertificateId(partnerId, productKey);
    const url = `https://app.aipify.ai${CSP_CERTIFICATE_VERIFY_PATH_PREFIX}${id}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareFeedback(hubLabels.shareCopied);
      window.setTimeout(() => setShareFeedback(null), 2500);
    } catch {
      setShareFeedback(null);
    }
  }

  function tryOpenCourse(productKey: string, contentAvailable: boolean) {
    if (!contentAvailable || !isAcademyCertificateProductKey(productKey)) {
      setShareFeedback(hubLabels.contentUnavailableBody);
      window.setTimeout(() => setShareFeedback(null), 4000);
      return;
    }
    openCourse(productKey);
  }

  if (view === "hub") {
    return (
      <div className="space-y-6">
        <header className="overflow-hidden rounded-2xl border border-[#E3E5EF] bg-[#F0EAFE] px-6 py-8 sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#7C3AED]">
            {hubLabels.brandEyebrow}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#20283A] sm:text-3xl">
            {hubLabels.heroTitle}
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#667085]">{hubLabels.heroBody}</p>
          <p className="mt-3 text-sm font-bold uppercase tracking-wide text-[#7C3AED]">
            {hubLabels.tagline}
          </p>
          <p className="mt-3 max-w-3xl text-sm font-medium text-[#20283A]">{hubLabels.welcomeTitle}</p>
          {hubNextAction === "pendingApplication" ? (
            <p className="mt-2 max-w-3xl text-sm text-[#667085]">{hubLabels.pendingApplication}</p>
          ) : null}
          {hubNextAction === "approvedNeedCert" ? (
            <p className="mt-2 max-w-3xl text-sm text-[#667085]">{hubLabels.approvedNeedCert}</p>
          ) : null}
          {hubNextAction === "passedPendingApproval" ? (
            <p className="mt-2 max-w-3xl text-sm text-[#667085]">{hubLabels.passedPendingApproval}</p>
          ) : null}
          {hubNextAction === "certifiedSalesPendingAccess" ? (
            <p className="mt-2 max-w-3xl text-sm text-[#667085]">{hubLabels.certifiedSalesPendingAccess}</p>
          ) : null}
          {hubNextAction === "readyToSell" ? (
            <p className="mt-2 max-w-3xl text-sm font-semibold text-[#15803D]">{hubLabels.readyToSell}</p>
          ) : null}
        </header>

        <dl className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#E3E5EF] bg-white p-5 shadow-sm">
            <dt className="flex items-center gap-2 text-xs font-medium text-[#667085]">
              <Award className="h-4 w-4 text-[#7C3AED]" aria-hidden />
              {hubLabels.certificationsMetric}
            </dt>
            <dd className="mt-2 text-3xl font-bold text-[#20283A]">{passedCount}</dd>
          </div>
          <div className="rounded-2xl border border-[#E3E5EF] bg-white p-5 shadow-sm">
            <dt className="flex items-center gap-2 text-xs font-medium text-[#667085]">
              <BookOpen className="h-4 w-4 text-[#7C3AED]" aria-hidden />
              {hubLabels.coursesMetric}
            </dt>
            <dd className="mt-2 text-3xl font-bold text-[#20283A]">{courseCount}</dd>
          </div>
          <div className="rounded-2xl border border-[#E3E5EF] bg-white p-5 shadow-sm">
            <dt className="flex items-center gap-2 text-xs font-medium text-[#667085]">
              <CheckCircle2 className="h-4 w-4 text-[#15803D]" aria-hidden />
              {hubLabels.completedMetric}
            </dt>
            <dd className="mt-2 text-3xl font-bold text-[#20283A]">{completedPct} %</dd>
          </div>
        </dl>

        <div
          className="flex flex-wrap gap-4 border-b border-[#E3E5EF] pb-3 text-sm font-semibold"
          role="tablist"
          aria-label={hubLabels.productTabsLabel}
        >
          {(
            [
              ["all", hubLabels.tabAll],
              ["mine", hubLabels.tabMine],
              ["certificates", hubLabels.tabCertificates],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={hubTab === id}
              onClick={() => setHubTab(id)}
              className={
                hubTab === id
                  ? "text-[#7C3AED] underline decoration-2 underline-offset-8"
                  : "text-[#667085]"
              }
            >
              {label}
            </button>
          ))}
        </div>

        {hubTab !== "certificates" ? (
          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-[#20283A]">{hubLabels.sectionTitle}</h2>
            {shareFeedback && hubTab === "all" ? (
              <p className="text-sm font-medium text-[#667085]" role="status">
                {shareFeedback}
              </p>
            ) : null}
            {catalogLoading ? (
              <div className="flex min-h-[200px] items-center justify-center">
                <AipifyLoader centered />
              </div>
            ) : catalogError ? (
              <div className="rounded-2xl border border-[#E3E5EF] bg-white p-6 shadow-sm">
                <h3 className="text-base font-semibold text-[#20283A]">{hubLabels.catalogUnavailable}</h3>
                <button
                  type="button"
                  onClick={() => {
                    setCatalogError(false);
                    setCatalogCourses(null);
                    setCatalogReload((value) => value + 1);
                  }}
                  className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white"
                >
                  {hubLabels.catalogRetry}
                </button>
              </div>
            ) : visibleHubCourses.length === 0 ? (
              <div className="rounded-2xl border border-[#E3E5EF] bg-white p-6 shadow-sm">
                <h3 className="text-base font-semibold text-[#20283A]">
                  {hubTab === "all" ? hubLabels.catalogEmptyAuthorized : hubLabels.emptyMineTitle}
                </h3>
                <p className="mt-2 text-sm text-[#667085]">{hubLabels.emptyMineBody}</p>
                <button
                  type="button"
                  onClick={() => setHubTab("all")}
                  className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white"
                >
                  {hubLabels.nextCertificationCta}
                </button>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {visibleHubCourses.map((course) => {
                  const passed = isPassedKey(course.productKey);
                  const inProgress = certificationStatusForKey(course.productKey) === "in_progress";
                  const cta = passed
                    ? hubLabels.openCourse
                    : inProgress
                      ? hubLabels.continueWhereLeft
                      : hubLabels.startCourse;
                  const art =
                    course.artworkUrl ||
                    (isAcademyProductTab(course.productKey)
                      ? COURSE_ART[course.productKey]
                      : course.issuer.logoUrl);
                  return (
                    <article
                      key={course.courseKey}
                      className="flex flex-col rounded-2xl border border-[#E3E5EF] bg-white p-5 shadow-sm"
                    >
                      {art ? (
                        // eslint-disable-next-line @next/next/no-img-element -- local SVG / remote course art
                        <img
                          src={art}
                          alt={course.title}
                          width={960}
                          height={540}
                          className="aspect-video w-full rounded-[10px] object-cover"
                        />
                      ) : (
                        <div className="aspect-video w-full rounded-[10px] bg-[#F0EAFE]" aria-hidden />
                      )}
                      <p className="mt-3 text-xs font-medium text-[#667085]">
                        {hubLabels.issuerLabel}: {course.issuer.legalName}
                      </p>
                      <p
                        className={`mt-1 inline-flex items-center gap-1.5 text-sm font-semibold ${
                          passed ? "text-[#15803D]" : "text-[#7C3AED]"
                        }`}
                      >
                        {passed ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : null}
                        {passed
                          ? academyHubPassedPendingApproval(certificatePartnerStatus)
                            ? hubLabels.passedPendingApproval
                            : fillAcademyTemplate(hubLabels.certifiedForProduct, {
                                product: resolveAcademyCatalogTitle({
                                  title: course.title,
                                  productKey: course.productKey,
                                  courseKey: course.courseKey,
                                  locale,
                                }),
                              })
                          : inProgress
                            ? hubLabels.statusInProgress
                            : hubLabels.statusAvailable}
                      </p>
                      <h3 className="mt-1 text-xl font-semibold text-[#20283A]">
                        {resolveAcademyCatalogTitle({
                          title: course.title,
                          productKey: course.productKey,
                          courseKey: course.courseKey,
                          locale,
                        })}
                      </h3>
                      <p className="mt-1 text-sm text-[#667085]">{course.summary}</p>
                      <p className="mt-2 text-sm text-[#667085]">
                        {course.chapterCount > 0
                          ? `${course.chapterCount} ${hubLabels.chaptersLabel}`
                          : `${course.examQuestionCount} ${hubLabels.examQuestionsLabel}`}
                      </p>
                      <button
                        type="button"
                        onClick={() => tryOpenCourse(course.productKey, course.contentAvailable)}
                        className="mt-4 inline-flex min-h-11 w-fit items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white"
                      >
                        {cta}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-[#20283A]">{hubLabels.certificatesTitle}</h2>
              <p className="mt-2 text-sm text-[#667085]">{hubLabels.certificatesBody}</p>
              {shareFeedback ? (
                <p className="mt-2 text-sm font-medium text-[#15803D]" role="status">
                  {shareFeedback}
                </p>
              ) : null}
            </div>
            {hubCourses.filter((c) => isPassedKey(c.productKey)).length === 0 ? (
              <div className="rounded-2xl border border-[#E3E5EF] bg-white p-6 shadow-sm">
                <h3 className="text-base font-semibold text-[#20283A]">
                  {hubLabels.emptyCertificatesTitle}
                </h3>
                <p className="mt-2 text-sm text-[#667085]">{hubLabels.emptyCertificatesBody}</p>
                <button
                  type="button"
                  onClick={() => setHubTab("all")}
                  className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white"
                >
                  {hubLabels.nextCertificationCta}
                </button>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {hubCourses
                  .filter((c) => isPassedKey(c.productKey))
                  .map((course) => {
                    const cert = portal?.overview.certifications.find(
                      (c) => c.productKey === course.productKey,
                    );
                    const canOpen = isAcademyCertificateProductKey(course.productKey) && course.contentAvailable;
                    const pdfHref = canOpen
                      ? `/api/certified-sales-partner/academy/certificate?locale=${encodeURIComponent(locale)}&product_key=${encodeURIComponent(course.productKey)}`
                      : null;
                    const verifyHref =
                      partnerId && isAcademyCertificateProductKey(course.productKey)
                        ? `${CSP_CERTIFICATE_VERIFY_PATH_PREFIX}${deriveCspCertificateId(partnerId, course.productKey)}`
                        : null;
                    return (
                      <article
                        key={course.courseKey}
                        className="flex flex-col overflow-hidden rounded-2xl border border-[#E3E5EF] bg-white shadow-sm"
                      >
                        <div className="border-b border-[#E3E5EF] bg-[color:var(--aipify-canvas)] px-5 py-6">
                          <p className="text-center text-xs font-semibold uppercase tracking-wide text-[#667085]">
                            {course.issuer.legalName}
                          </p>
                          <p className="mt-2 text-center text-2xl font-semibold text-[#20283A]">
                            {resolveAcademyCatalogTitle({
                              title: course.title,
                              productKey: course.productKey,
                              courseKey: course.courseKey,
                              locale,
                            })}
                          </p>
                          <p className="mt-3 inline-flex w-full items-center justify-center gap-1.5 text-sm font-semibold text-[#15803D]">
                            <CheckCircle2 className="h-4 w-4" aria-hidden />
                            {academyHubPassedPendingApproval(certificatePartnerStatus)
                              ? hubLabels.passedPendingApproval
                              : fillAcademyTemplate(hubLabels.certifiedForProduct, {
                                  product: resolveAcademyCatalogTitle({
                                    title: course.title,
                                    productKey: course.productKey,
                                    courseKey: course.courseKey,
                                    locale,
                                  }),
                                })}
                          </p>
                        </div>
                        <div className="flex flex-1 flex-col gap-2 p-5">
                          <p className="text-sm text-[#667085]">
                            {hubLabels.issuerLabel}: {course.issuer.legalName}
                          </p>
                          {cert?.passedAt ? (
                            <p className="text-sm text-[#667085]">
                              {new Date(cert.passedAt).toLocaleDateString(locale)}
                            </p>
                          ) : null}
                          <div className="mt-auto flex flex-wrap gap-2 pt-3">
                            {canOpen ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (!isAcademyCertificateProductKey(course.productKey)) return;
                                  openCourse(course.productKey);
                                }}
                                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#7C3AED] px-3 text-sm font-semibold text-white"
                              >
                                <Award className="h-4 w-4" aria-hidden />
                                {hubLabels.viewCertificate}
                              </button>
                            ) : null}
                            {pdfHref ? (
                              <a
                                href={pdfHref}
                                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#E3E5EF] px-3 text-sm font-semibold text-[#20283A]"
                              >
                                <Download className="h-4 w-4" aria-hidden />
                                {hubLabels.downloadCertificate}
                              </a>
                            ) : null}
                            {isAcademyCertificateProductKey(course.productKey) ? (
                              <button
                                type="button"
                                onClick={() => void copyVerifyLink(course.productKey)}
                                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#E3E5EF] px-3 text-sm font-semibold text-[#20283A]"
                              >
                                <Share2 className="h-4 w-4" aria-hidden />
                                {hubLabels.shareCertificate}
                              </button>
                            ) : null}
                            {verifyHref ? (
                              <a
                                href={verifyHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#E3E5EF] px-3 text-sm font-semibold text-[#20283A]"
                              >
                                <ExternalLink className="h-4 w-4" aria-hidden />
                                {hubLabels.verifyCertificate}
                              </a>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    );
                  })}
              </div>
            )}
          </section>
        )}

        <section className="rounded-2xl border border-[#E3E5EF] bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-[#7C3AED]">{hubLabels.helpTitle}</h2>
          <p className="mt-1 text-sm text-[#667085]">{hubLabels.helpBody}</p>
          <button
            type="button"
            onClick={() => dispatchOpenKompis(hubLabels.kompisPrompt)}
            className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-[#C4B5FD] bg-white px-4 text-sm font-semibold text-[#7C3AED]"
          >
            {hubLabels.askKompis}
          </button>
        </section>
      </div>
    );
  }

  if (view === "quiz") {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={returnToCourseFromQuiz}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#7938ED]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {examLabels.returnToCourse}
        </button>
        <div className="mx-auto w-full max-w-[1100px]">
          <CertifiedSalesPartnerExamPanel
            labels={examLabels}
            locale={locale}
            productKey={product}
            productName={
              activeCourse
                ? resolveAcademyCatalogTitle({
                    title: activeCourse.title,
                    productKey: product,
                    courseKey: activeCourse.courseKey,
                    locale,
                  })
                : presentation.productName
            }
            autoStart={examMode === "practice" || !alreadyPassed}
            alreadyPassed={alreadyPassed && examMode !== "practice"}
            passedScore={productCert?.score ?? null}
            passedAt={productCert?.passedAt ?? null}
            requestedMode={examMode}
            onPhaseChange={setExamPhase}
            onReturnToCourse={returnToCourseFromQuiz}
          />
        </div>
      </div>
    );
  }

  // Course player — lesson only (no second marketing landing, no product tabs, no side exam).
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        {safeReturnTo ? (
          <Link
            href={safeReturnTo}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#7938ED]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {hubLabels.returnToSeller}
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => {
              setView("hub");
              setExamPhase("idle");
            }}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#7938ED]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {hubLabels.backToHub}
          </button>
        )}
        <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
          {hubLabels.issuerLabel}:{" "}
          <span className="text-[#1F2937]">
            {activeCourse?.issuer.legalName ??
              (isAcademyProductTab(product) ? hubLabels.aipifyIssuerName : "")}
          </span>
        </p>
      </div>

      <header className="rounded-2xl border border-[#E2E8F0] bg-[#F0E9FC] px-5 py-4 sm:px-6">
        <h1 className="text-xl font-semibold tracking-tight text-[#1F2937] sm:text-2xl">
          {activeCourse
            ? resolveAcademyCatalogTitle({
                title: activeCourse.title,
                productKey: product,
                courseKey: activeCourse.courseKey,
                locale,
              })
            : fillAcademyTemplate(lessonsLabels.title, {
                ...heroValues,
                product: heroValues.product,
              })}
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          {`${presentation.lessons.length || activeCourse?.chapterCount || 0} ${hubLabels.chaptersLabel}`}
        </p>
      </header>

      {isAcademyProductTab(product) ? (
        <CertifiedSalesPartnerLessonsPanel
          labels={lessonsLabels}
          locale={locale}
          productId={product}
          examLocked={examActive}
          hideHero
          onStartPractice={() => openQuiz("practice")}
          onStartExam={alreadyPassed ? undefined : () => openQuiz("certification")}
        />
      ) : (
        <div className="rounded-2xl border border-[#E3E5EF] bg-white p-5 shadow-sm">
          <p className="text-sm text-[#667085]">{activeCourse?.summary || lessonsLabels.examReadyBody}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openQuiz("practice")}
              className="inline-flex min-h-11 items-center rounded-xl border border-[#E3E5EF] px-4 text-sm font-semibold text-[#20283A]"
            >
              {lessonsLabels.startPracticeCta}
            </button>
            {alreadyPassed ? null : (
              <button
                type="button"
                onClick={() => openQuiz("certification")}
                className="inline-flex min-h-11 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white"
              >
                {lessonsLabels.startExamCta}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
