"use client";

import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AppCountryStartGuidance } from "@/components/app/growth/AppCountryStartGuidance";
import { AppGrowthRecommendations } from "@/components/app/growth/AppGrowthRecommendations";
import { sellerApplyHref } from "@/lib/app-growth/destinations";
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";
import type { AppCountryStartGuidanceLabels } from "@/components/app/growth/AppCountryStartGuidance";
import type { AppGrowthRecommendationLabels } from "@/components/app/growth/AppGrowthRecommendations";

export type AppPersonalWorkspaceLabels = {
  title: string;
  body: string;
  connectWebsiteLater: string;
  openStore: string;
  becomeSeller: string;
  completeWorkspace: string;
  askKompis: string;
  openProfile: string;
  freeLicenseActive: string;
  websiteNotConnected: string;
  showFreeLicense: boolean;
  showWebsiteNotConnected: boolean;
  locale: string;
  growth: AppGrowthRecommendationLabels;
  country: AppCountryStartGuidanceLabels;
};

export function AppPersonalWorkspaceSurface({
  labels,
}: {
  labels: AppPersonalWorkspaceLabels;
}) {
  return (
    <div className={`${AppLayoutClasses.page} ${AppLayoutClasses.sectionGap}`}>
      <section className={AppLayoutClasses.card}>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--aipify-text-primary)]">
          {labels.title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--aipify-text-secondary)]">
          {labels.body}
        </p>
        <p className="mt-2 text-sm text-[var(--aipify-text-muted)]">{labels.connectWebsiteLater}</p>
        {labels.showFreeLicense ? (
          <p className="mt-3 text-sm font-medium text-[var(--aipify-text-primary)]">
            {labels.freeLicenseActive}
          </p>
        ) : null}
        {labels.showWebsiteNotConnected ? (
          <p className="mt-1 text-sm text-[var(--aipify-text-secondary)]">{labels.websiteNotConnected}</p>
        ) : null}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/app/explore"
            className="inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
          >
            {labels.openStore}
          </Link>
          <Link
            href="/register/workspace"
            className="inline-flex min-h-10 items-center rounded-xl border border-[var(--aipify-border)] bg-white px-4 text-sm font-medium text-[var(--aipify-text-primary)]"
          >
            {labels.completeWorkspace}
          </Link>
          <a
            href={sellerApplyHref(labels.locale)}
            className="inline-flex min-h-10 items-center rounded-xl border border-[var(--aipify-border)] bg-white px-4 text-sm font-medium text-[var(--aipify-text-primary)]"
          >
            {labels.becomeSeller}
          </a>
          <Link
            href="/app/profile"
            className="inline-flex min-h-10 items-center rounded-xl border border-[var(--aipify-border)] bg-white px-4 text-sm font-medium text-[var(--aipify-text-primary)]"
          >
            {labels.openProfile}
          </Link>
          <button
            type="button"
            onClick={() => dispatchOpenKompis(`${labels.askKompis}: ${labels.title}`)}
            className="inline-flex min-h-10 items-center rounded-xl border border-[var(--aipify-border)] bg-white px-4 text-sm font-medium text-[var(--aipify-text-primary)]"
          >
            {labels.askKompis}
          </button>
        </div>
      </section>
      <AppGrowthRecommendations
        labels={labels.growth}
        locale={labels.locale}
        showSellerCard
        showAcademyCta={false}
      />
      <AppCountryStartGuidance labels={labels.country} locale={labels.locale} />
      <ProductOfAipifyFooter module="app" contentKey="personal_workspace" />
    </div>
  );
}
