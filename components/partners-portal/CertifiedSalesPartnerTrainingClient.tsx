"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Building2, GraduationCap, Handshake } from "lucide-react";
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
  const [hubTab, setHubTab] = useState<"all" | "mine" | "certificates">("all");
  const [view, setView] = useState<"hub" | "course">(initialProduct ? "course" : "hub");
  const [product, setProduct] = useState<CspAcademyProductId>(initialProduct ?? "kompis_web");
  const examActive = examPhase === "starting" || examPhase === "in_progress" || examPhase === "submitting";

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

  const passedCount = presentations.filter(({ id }) => {
    const cert = portal?.overview.certifications.find((c) => c.productKey === id);
    const row = portal?.overview.products.find((p) => p.productKey === id);
    return cert?.status === "passed" || row?.certificationStatus === "passed";
  }).length;
  const courseCount = presentations.length;
  const completedPct =
    courseCount === 0 ? 0 : Math.round((passedCount / courseCount) * 100);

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

  function isPassed(id: CspAcademyProductId): boolean {
    const cert = portal?.overview.certifications.find((c) => c.productKey === id);
    const row = portal?.overview.products.find((p) => p.productKey === id);
    return cert?.status === "passed" || row?.certificationStatus === "passed";
  }

  const visibleCourses = presentations.filter(({ id }) => {
    if (hubTab === "all") return true;
    if (hubTab === "mine") return true;
    if (hubTab === "certificates") return isPassed(id);
    return true;
  });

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
            <dt className="text-xs font-medium text-[#667085]">{hubLabels.certificationsMetric}</dt>
            <dd className="mt-2 text-3xl font-bold text-[#20283A]">{passedCount}</dd>
          </div>
          <div className="rounded-2xl border border-[#E3E5EF] bg-white p-5 shadow-sm">
            <dt className="text-xs font-medium text-[#667085]">{hubLabels.coursesMetric}</dt>
            <dd className="mt-2 text-3xl font-bold text-[#20283A]">{courseCount}</dd>
          </div>
          <div className="rounded-2xl border border-[#E3E5EF] bg-white p-5 shadow-sm">
            <dt className="text-xs font-medium text-[#667085]">{hubLabels.completedMetric}</dt>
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
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visibleCourses.map(({ id, presentation: course }) => {
                const passed = isPassed(id);
                const cta = passed
                  ? hubLabels.viewCertificate
                  : hubLabels.startCourse;
                return (
                  <article
                    key={id}
                    className="flex flex-col rounded-2xl border border-[#E3E5EF] bg-white p-5 shadow-sm"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- local SVG course art */}
                    <img
                      src={COURSE_ART[id]}
                      alt=""
                      width={960}
                      height={540}
                      className="aspect-video w-full rounded-[10px] object-cover"
                    />
                    <p
                      className={`mt-3 text-sm font-semibold ${
                        passed ? "text-[#15803D]" : "text-[#7C3AED]"
                      }`}
                    >
                      {passed ? hubLabels.statusCertified : hubLabels.statusAvailable}
                    </p>
                    <h3 className="mt-1 text-xl font-semibold text-[#20283A]">
                      {course.productName}
                    </h3>
                    <p className="mt-1 text-sm text-[#667085]">
                      {id === "kompis_web"
                        ? hubLabels.kompisWebBlurb
                        : id === "kompis_bedrift"
                          ? hubLabels.kompisBedriftBlurb
                          : hubLabels.salesPartnerBlurb}
                    </p>
                    <p className="mt-2 text-sm text-[#667085]">
                      {id === "kompis_web"
                        ? `${course.lessons.length} ${hubLabels.chaptersLabel}`
                        : `${course.questionsPerAttempt} ${hubLabels.examQuestionsLabel}`}
                    </p>
                    <button
                      type="button"
                      onClick={() => openCourse(id)}
                      className="mt-4 inline-flex min-h-11 w-fit items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white"
                    >
                      {cta}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="rounded-2xl border border-[#E3E5EF] bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-[#20283A]">{hubLabels.certificatesTitle}</h2>
            <p className="mt-2 text-sm text-[#667085]">{hubLabels.certificatesBody}</p>
            <ul className="mt-4 space-y-3">
              {presentations
                .filter(({ id }) => isPassed(id))
                .map(({ id, presentation: course }) => (
                  <li
                    key={id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E3E5EF] px-4 py-3"
                  >
                    <span className="font-semibold text-[#20283A]">{course.productName}</span>
                    <a
                      href={`/api/certified-sales-partner/academy/certificate?locale=${encodeURIComponent(locale)}&product_key=${encodeURIComponent(id)}`}
                      className="text-sm font-semibold text-[#7C3AED]"
                    >
                      {hubLabels.viewCertificate}
                    </a>
                  </li>
                ))}
            </ul>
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
            onStartExam={
              alreadyPassed
                ? undefined
                : () => {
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
              autoStart={!alreadyPassed && examOpen}
              compact
              alreadyPassed={alreadyPassed}
              passedScore={productCert?.score ?? null}
              passedAt={productCert?.passedAt ?? null}
              onPhaseChange={setExamPhase}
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
              <button
                type="button"
                onClick={() => setExamOpen(true)}
                className="mt-5 inline-flex rounded-xl bg-[#7253EA] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5f42d1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--aipify-focus-ring)]"
              >
                {lessonsLabels.startExamCta}
              </button>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
