"use client";

import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { sellerApplyHref } from "@/lib/app-growth/destinations";
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";

export type AppFreeAccountWelcomeLabels = {
  title: string;
  body: string;
  freeLicenseActive: string;
  websiteNotConnected: string;
  connectWebsiteLater: string;
  openStore: string;
  openProfile: string;
  becomeSeller: string;
  askKompis: string;
};

export function AppFreeAccountWelcome({
  labels,
  locale,
  showWebsiteNotConnected,
}: {
  labels: AppFreeAccountWelcomeLabels;
  locale: string;
  showWebsiteNotConnected: boolean;
}) {
  return (
    <section className={`${AppLayoutClasses.card} mb-6`}>
      <h2 className="text-xl font-semibold tracking-tight text-[var(--aipify-text-primary)]">
        {labels.title}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--aipify-text-secondary)]">
        {labels.body}
      </p>
      <p className="mt-3 text-sm font-medium text-[var(--aipify-text-primary)]">
        {labels.freeLicenseActive}
      </p>
      {showWebsiteNotConnected ? (
        <p className="mt-1 text-sm text-[var(--aipify-text-secondary)]">{labels.websiteNotConnected}</p>
      ) : null}
      <p className="mt-2 text-sm text-[var(--aipify-text-muted)]">{labels.connectWebsiteLater}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link
          href="/app/explore"
          className="inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white"
        >
          {labels.openStore}
        </Link>
        <Link
          href="/app/profile"
          className="inline-flex min-h-10 items-center rounded-xl border border-[var(--aipify-border)] bg-white px-4 text-sm font-medium text-[var(--aipify-text-primary)]"
        >
          {labels.openProfile}
        </Link>
        <a
          href={sellerApplyHref(locale)}
          className="inline-flex min-h-10 items-center rounded-xl border border-[var(--aipify-border)] bg-white px-4 text-sm font-medium text-[var(--aipify-text-primary)]"
        >
          {labels.becomeSeller}
        </a>
        <button
          type="button"
          onClick={() => dispatchOpenKompis(`${labels.askKompis}: ${labels.title}`)}
          className="inline-flex min-h-10 items-center rounded-xl border border-[var(--aipify-border)] bg-white px-4 text-sm font-medium text-[var(--aipify-text-primary)]"
        >
          {labels.askKompis}
        </button>
      </div>
    </section>
  );
}
