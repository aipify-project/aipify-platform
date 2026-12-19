"use client";

import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";

export type AppPersonalWorkspaceLabels = {
  title: string;
  body: string;
  connectWebsiteLater: string;
  openStore: string;
  becomeSeller: string;
  completeWorkspace: string;
  askKompis: string;
  openProfile: string;
};

export function AppPersonalWorkspaceSurface({
  labels,
  children,
}: {
  labels: AppPersonalWorkspaceLabels;
  children?: React.ReactNode;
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
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/app/store"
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
          <Link
            href="/growth-partners"
            className="inline-flex min-h-10 items-center rounded-xl border border-[var(--aipify-border)] bg-white px-4 text-sm font-medium text-[var(--aipify-text-primary)]"
          >
            {labels.becomeSeller}
          </Link>
          <Link
            href="/app/profile"
            className="inline-flex min-h-10 items-center rounded-xl border border-[var(--aipify-border)] bg-white px-4 text-sm font-medium text-[var(--aipify-text-primary)]"
          >
            {labels.openProfile}
          </Link>
          <button
            type="button"
            onClick={() => dispatchOpenKompis()}
            className="inline-flex min-h-10 items-center rounded-xl border border-[var(--aipify-border)] bg-white px-4 text-sm font-medium text-[var(--aipify-text-primary)]"
          >
            {labels.askKompis}
          </button>
        </div>
      </section>
      {children}
      <ProductOfAipifyFooter module="app" contentKey="personal_workspace" />
    </div>
  );
}
