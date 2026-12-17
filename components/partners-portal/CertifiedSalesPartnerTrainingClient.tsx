"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  GraduationCap,
  Handshake,
  Share2,
} from "lucide-react";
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
  ACADEMY_VISIBLE_PRODUCT_TABS,
  buildAcademyProductPresentation,
  fillAcademyTemplate,
  isAcademyProductTab,
  type CspAcademyProductId,
} from "@/lib/certified-sales-partner/academy";
import {
  buildEligibleAcademyCatalog,
  type EligibleAcademyCourse,
} from "@/lib/certified-sales-partner/academy/eligible-academy-catalog";
import { AipifyTabs } from "./design";
import { LearningPath } from "./sales-experience";
import type { LearningStageModel } from "./sales-experience";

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
  contentUnavailableBody?: string;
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
  learning,
  initialProduct,
}: {
  locale: string;
  lessonsLabels: CspLessonsLabels;
  examLabels: CspExamLabels;
  hubLabels: CspAcademyHubLabels;
  learning?: {
    title: string;
    support: string;
    stages: LearningStageModel[];
    passedStatus: string;
    notPassedStatus: string;
  };
  /** Deep-link into a course (product CTA). Hub remains the default entry. */
  initialProduct?: CspAcademyProductId | null;
}) {
  const portal = useCspPortal();
  const [examPhase, setExamPhase] = useState<CspExamPhase>("idle");
  const [examOpen, setExamOpen] = useState(false);
  const [examMode, setExamMode] = useState<"practice" | "certification">("certification");
  const [hubTab, setHubTab] = useState<"all" | "mine" | "certificates">("all");
  const [view, setView] = useState<"hub" | "course">(initialProduct ? "course" : "hub");
  const [product, setProduct] = useState<CspAcademyProductId>(initialProduct ?? "kompis_web");
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [catalogCourses, setCatalogCourses] = useState<EligibleAcademyCourse[] | null>(null);
  const examActive =
    examMode === "certification" &&
    (examPhase === "starting" || examPhase === "in_progress" || examPhase === "submitting");

  const blurbs = useMemo(
    () =>
      ({
        kompis_web: hubLabels.kompisWebBlurb,
        kompis_bedrift: hubLabels.kompisBedriftBlurb,
        sales_partner: hubLabels.salesPartnerBlurb,
      }) as const,
    [hubLabels.kompisWebBlurb, hubLabels.kompisBedriftBlurb, hubLabels.salesPartnerBlurb],
  );

  const fallbackCatalog = useMemo(
    () => buildEligibleAcademyCatalog({ locale, blurbs }),
    [locale, blurbs],
  );

  const hubCourses = catalogCourses ?? fallbackCatalog.courses;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/certified-sales-partner/academy/courses?locale=${encodeURIComponent(locale)}`,
          { credentials: "same-origin" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { courses?: EligibleAcademyCourse[] };
        if (!cancelled && Array.isArray(data.courses) && data.courses.length > 0) {
          setCatalogCourses(data.courses);
        }
      } catch {
        /* keep fallback */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locale]);

  const presentations = useMemo(
    () =>
      ACADEMY_VISIBLE_PRODUCT_TABS.map((id) => ({
        id,
        presentation: buildAcademyProductPresentation(id, locale),
      })),
    [locale],
  );

  const presentation = useMemo(
    () => buildAcademyProductPresentation(product, locale),
    [locale, product],
  );

  const productCert = useMemo(() => {
    const rows = portal?.overview.certifications ?? [];
    const fromCerts = rows.find((c) => c.productKey === product) ?? null;
    if (fromCerts) return fromCerts;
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
  }, [portal, product]);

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

  function certificationStatusForKey(productKey: string): string | null {
    const cert = portal?.overview.certifications.find((c) => c.productKey === productKey);
    const row = portal?.overview.products.find((p) => p.productKey === productKey);
    return cert?.status ?? row?.certificationStatus ?? null;
  }

  const tabItems = ACADEMY_VISIBLE_PRODUCT_TABS.map((id) => {
    const label =
      id === "kompis_web"
        ? hubLabels.kompisWeb
        : id === "kompis_bedrift"
          ? hubLabels.kompisBedrift
          : hubLabels.salesPartner;
    const icon =
      id === "kompis_web" ? (
        <GraduationCap className="h-4 w-4" aria-hidden />
      ) : id === "kompis_bedrift" ? (
        <Building2 className="h-4 w-4" aria-hidden />
      ) : (
        <Handshake className="h-4 w-4" aria-hidden />
      );
    return { id, label, icon };
  });

  function openCourse(id: CspAcademyProductId) {
    setProduct(id);
    setExamOpen(false);
    setExamPhase("idle");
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

  const partnerId = portal?.overview.partnerId ?? null;

  async function copyVerifyLink(productKey: string) {
    if (!partnerId || !isAcademyProductTab(productKey)) return;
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
    if (!contentAvailable || !isAcademyProductTab(productKey)) {
      setShareFeedback(
        hubLabels.contentUnavailableBody ??
          "This course is published, but learning content is not available in the seller app yet.",
      );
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
            {visibleHubCourses.length === 0 ? (
              <div className="rounded-2xl border border-[#E3E5EF] bg-white p-6 shadow-sm">
                <h3 className="text-base font-semibold text-[#20283A]">{hubLabels.emptyMineTitle}</h3>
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
                      ? hubLabels.continueCourse
                      : hubLabels.startCourse;
                  const art =
                    course.artworkUrl ||
                    (isAcademyProductTab(course.productKey)
                      ? COURSE_ART[course.productKey]
                      : COURSE_ART.kompis_web);
                  return (
                    <article
                      key={course.courseKey}
                      className="flex flex-col rounded-2xl border border-[#E3E5EF] bg-white p-5 shadow-sm"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- local SVG / remote course art */}
                      <img
                        src={art}
                        alt=""
                        width={960}
                        height={540}
                        className="aspect-video w-full rounded-[10px] object-cover"
                      />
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
                          ? hubLabels.statusCertified
                          : inProgress
                            ? hubLabels.statusInProgress
                            : hubLabels.statusAvailable}
                      </p>
                      <h3 className="mt-1 text-xl font-semibold text-[#20283A]">{course.title}</h3>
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
                    const canOpen = isAcademyProductTab(course.productKey) && course.contentAvailable;
                    const pdfHref = canOpen
                      ? `/api/certified-sales-partner/academy/certificate?locale=${encodeURIComponent(locale)}&product_key=${encodeURIComponent(course.productKey)}`
                      : null;
                    const verifyHref =
                      partnerId && isAcademyProductTab(course.productKey)
                        ? `${CSP_CERTIFICATE_VERIFY_PATH_PREFIX}${deriveCspCertificateId(partnerId, course.productKey)}`
                        : null;
                    return (
                      <article
                        key={course.courseKey}
                        className="flex flex-col overflow-hidden rounded-2xl border border-[#E3E5EF] bg-white shadow-sm"
                      >
                        <div className="border-b border-[#E3E5EF] bg-[#F7F6F3] px-5 py-6">
                          <p className="text-center text-xs font-semibold uppercase tracking-wide text-[#667085]">
                            {course.issuer.legalName}
                          </p>
                          <p className="mt-2 text-center text-2xl font-semibold text-[#20283A]">
                            {course.title}
                          </p>
                          <p className="mt-3 inline-flex w-full items-center justify-center gap-1.5 text-sm font-semibold text-[#15803D]">
                            <CheckCircle2 className="h-4 w-4" aria-hidden />
                            {hubLabels.statusCertified}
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
                                  if (!isAcademyProductTab(course.productKey)) return;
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
                            {isAcademyProductTab(course.productKey) ? (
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
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => {
          setView("hub");
          setExamOpen(false);
          setExamPhase("idle");
        }}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#7C3AED]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {hubLabels.backToHub}
      </button>

      {learning ? (
        <LearningPath
          title={learning.title}
          support={learning.support}
          stages={learning.stages.map((stage) =>
            stage.id === "pass"
              ? {
                  ...stage,
                  status: alreadyPassed ? learning.passedStatus : learning.notPassedStatus,
                }
              : stage,
          )}
        />
      ) : null}

      <header className="overflow-hidden rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] shadow-sm">
        <div className="flex flex-col gap-5 bg-[linear-gradient(135deg,rgba(114,83,234,0.10),rgba(246,248,252,0.9))] px-6 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#7C3AED] text-white">
                <GraduationCap className="h-6 w-6" aria-hidden />
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element -- brand mark for academy hero */}
              <img
                src="/website-kompis/design-v1/brand/aipify-logo-dark.png"
                alt="Aipify"
                width={140}
                height={42}
                className="h-9 w-auto"
              />
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#7253EA]">
              {fillAcademyTemplate(lessonsLabels.eyebrow, heroValues)}
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[color:var(--aipify-text-primary)] sm:text-3xl">
              {fillAcademyTemplate(lessonsLabels.heroTitle, heroValues)}
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[color:var(--aipify-text-secondary)]">
              {fillAcademyTemplate(lessonsLabels.heroBody, heroValues)}
            </p>
            <p className="mt-3 inline-flex rounded-full border border-[#D8D0F5] bg-white/80 px-3 py-1 text-xs font-semibold text-[#5538D3]">
              {presentation.certificationLive
                ? hubLabels.officialCertification
                : hubLabels.practiceMode}
            </p>
          </div>
        </div>
      </header>

      <AipifyTabs
        ariaLabel={hubLabels.productTabsLabel}
        activeId={product}
        onChange={(id) => {
          if (!isAcademyProductTab(id)) return;
          setProduct(id);
          setExamOpen(false);
          setExamPhase("idle");
          setExamMode("certification");
        }}
        items={tabItems}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(22rem,0.85fr)] xl:items-start">
        <div className={examActive ? "pointer-events-none select-none xl:opacity-70" : undefined}>
          <CertifiedSalesPartnerLessonsPanel
            labels={lessonsLabels}
            locale={locale}
            productId={product}
            examLocked={examActive}
            hideHero
            onStartPractice={() => {
              setExamMode("practice");
              setExamOpen(true);
              setExamPhase("idle");
            }}
            onStartExam={
              alreadyPassed
                ? undefined
                : () => {
                    setExamMode("certification");
                    setExamOpen(true);
                    setExamPhase("idle");
                  }
            }
          />
        </div>

        <aside
          id="csp-certification-exam"
          className="xl:sticky xl:top-4"
          aria-label={examLabels.title}
        >
          {alreadyPassed || examOpen || examPhase !== "idle" ? (
            <CertifiedSalesPartnerExamPanel
              labels={examLabels}
              locale={locale}
              productKey={product}
              autoStart={examOpen && (examMode === "practice" || !alreadyPassed)}
              compact
              alreadyPassed={alreadyPassed && examMode !== "practice"}
              passedScore={productCert?.score ?? null}
              passedAt={productCert?.passedAt ?? null}
              requestedMode={examMode}
              onPhaseChange={setExamPhase}
              onReturnToCourse={() => {
                setExamOpen(false);
                setExamPhase("idle");
                setExamMode("certification");
              }}
            />
          ) : (
            <section className="rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
                {fillAcademyTemplate(examLabels.title, heroValues)}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[color:var(--aipify-text-secondary)]">
                {fillAcademyTemplate(examLabels.intro, heroValues)}
              </p>
              <p className="mt-3 text-xs font-semibold text-[#5538D3]">
                {presentation.certificationLive
                  ? hubLabels.officialCertification
                  : hubLabels.practiceMode}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setExamMode("practice");
                    setExamOpen(true);
                  }}
                  className="inline-flex min-h-11 rounded-xl border border-[#C4B5FD] bg-white px-4 py-2.5 text-sm font-semibold text-[#7938ED] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--aipify-focus-ring)]"
                >
                  {lessonsLabels.startPracticeCta}
                </button>
                {!alreadyPassed ? (
                  <button
                    type="button"
                    onClick={() => {
                      setExamMode("certification");
                      setExamOpen(true);
                    }}
                    className="inline-flex min-h-11 rounded-xl bg-[#7938ED] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#6D28D9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--aipify-focus-ring)]"
                  >
                    {lessonsLabels.startExamCta}
                  </button>
                ) : null}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
