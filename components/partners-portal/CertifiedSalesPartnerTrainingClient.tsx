"use client";

import { useMemo, useState } from "react";
import { Building2, GraduationCap, Handshake, Mic2 } from "lucide-react";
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
import { AipifyAlert, AipifyCard, AipifyTabs } from "./design";
import { LearningPath } from "./sales-experience";
import type { LearningStageModel } from "./sales-experience";

export type CspAcademyHubLabels = {
  productTabsLabel: string;
  kompisWeb: string;
  kompisBedrift: string;
  salesPartner: string;
  bedriftNotPublishedTitle: string;
  bedriftNotPublishedBody: string;
  salesPartnerDraftTitle: string;
  salesPartnerDraftBody: string;
  voiceFuture: string;
  voiceFutureBody: string;
};

type AcademyProductTab = "kompis_web" | "kompis_bedrift" | "sales_partner" | "aipify_voice";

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
  const [product, setProduct] = useState<AcademyProductTab>("kompis_web");
  const examActive = examPhase === "starting" || examPhase === "in_progress" || examPhase === "submitting";

  const kompisCert = useMemo(() => {
    const rows = portal?.overview.certifications ?? [];
    const fromCerts = rows.find((c) => c.productKey === "kompis_web") ?? null;
    if (fromCerts) return fromCerts;
    const productRow = portal?.overview.products.find((p) => p.productKey === "kompis_web");
    if (productRow?.certificationStatus === "passed") {
      return {
        productId: productRow.id,
        productKey: "kompis_web",
        status: "passed",
        score: null,
        passedAt: null,
      };
    }
    return null;
  }, [portal]);

  const alreadyPassed = kompisCert?.status === "passed";

  function renderExamWorkspace(productKey: "kompis_web" | "kompis_bedrift" | "sales_partner", passed: boolean) {
    return (
      <aside
        id="csp-certification-exam"
        className="xl:sticky xl:top-4"
        aria-label={examLabels.title}
      >
        {passed || examOpen || examPhase !== "idle" ? (
          <CertifiedSalesPartnerExamPanel
            labels={examLabels}
            locale={locale}
            productKey={productKey}
            autoStart={!passed && examOpen}
            compact
            alreadyPassed={passed}
            passedScore={productKey === "kompis_web" ? (kompisCert?.score ?? null) : null}
            passedAt={productKey === "kompis_web" ? (kompisCert?.passedAt ?? null) : null}
            onPhaseChange={setExamPhase}
          />
        ) : (
          <section className="rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{examLabels.title}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[color:var(--aipify-text-secondary)]">
              {examLabels.intro}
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
    );
  }

  return (
    <div className="space-y-6">
      {learning ? (
        <LearningPath
          title={learning.title}
          support={learning.support}
          stages={learning.stages.map((stage) =>
            stage.id === "pass"
              ? { ...stage, status: alreadyPassed ? learning.passedStatus : learning.notPassedStatus }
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
              {lessonsLabels.eyebrow}
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[color:var(--aipify-text-primary)] sm:text-3xl">
              {lessonsLabels.heroTitle}
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[color:var(--aipify-text-secondary)]">
              {lessonsLabels.heroBody}
            </p>
          </div>
        </div>
      </header>

      <AipifyTabs
        ariaLabel={hubLabels.productTabsLabel}
        activeId={product}
        onChange={(id) => {
          setProduct(id as AcademyProductTab);
          setExamOpen(false);
          setExamPhase("idle");
        }}
        items={[
          {
            id: "kompis_web",
            label: hubLabels.kompisWeb,
            icon: <GraduationCap className="h-4 w-4" aria-hidden />,
          },
          {
            id: "kompis_bedrift",
            label: hubLabels.kompisBedrift,
            icon: <Building2 className="h-4 w-4" aria-hidden />,
          },
          {
            id: "sales_partner",
            label: hubLabels.salesPartner,
            icon: <Handshake className="h-4 w-4" aria-hidden />,
          },
          {
            id: "aipify_voice",
            label: hubLabels.voiceFuture,
            icon: <Mic2 className="h-4 w-4" aria-hidden />,
          },
        ]}
      />

      {product === "kompis_web" ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(22rem,0.85fr)] xl:items-start">
          <div className={examActive ? "pointer-events-none select-none xl:opacity-70" : undefined}>
            <CertifiedSalesPartnerLessonsPanel
              labels={lessonsLabels}
              locale={locale}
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
          {renderExamWorkspace("kompis_web", alreadyPassed)}
        </div>
      ) : null}

      {product === "kompis_bedrift" ? (
        <div className="space-y-4">
          <AipifyAlert tone="info" title={hubLabels.bedriftNotPublishedTitle}>
            {hubLabels.bedriftNotPublishedBody}
          </AipifyAlert>
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(22rem,0.85fr)] xl:items-start">
            {renderExamWorkspace("kompis_bedrift", false)}
          </div>
        </div>
      ) : null}

      {product === "sales_partner" ? (
        <div className="space-y-4">
          <AipifyAlert tone="info" title={hubLabels.salesPartnerDraftTitle}>
            {hubLabels.salesPartnerDraftBody}
          </AipifyAlert>
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(22rem,0.85fr)] xl:items-start">
            {renderExamWorkspace("sales_partner", false)}
          </div>
        </div>
      ) : null}

      {product === "aipify_voice" ? (
        <AipifyCard>
          <AipifyAlert tone="neutral" title={hubLabels.voiceFuture}>
            {hubLabels.voiceFutureBody}
          </AipifyAlert>
        </AipifyCard>
      ) : null}
    </div>
  );
}
