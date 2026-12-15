"use client";

import { useMemo, useState } from "react";
import { Building2, GraduationCap, Handshake } from "lucide-react";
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
};

export function CertifiedSalesPartnerTrainingClient({
  locale,
  lessonsLabels,
  examLabels,
  hubLabels,
  learning,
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
}) {
  const portal = useCspPortal();
  const [examPhase, setExamPhase] = useState<CspExamPhase>("idle");
  const [examOpen, setExamOpen] = useState(false);
  const [product, setProduct] = useState<CspAcademyProductId>("kompis_web");
  const examActive = examPhase === "starting" || examPhase === "in_progress" || examPhase === "submitting";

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

  return (
    <div className="space-y-6">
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
