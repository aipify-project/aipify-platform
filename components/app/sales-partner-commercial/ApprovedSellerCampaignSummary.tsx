"use client";

import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  formatLedgerPercent,
  ledgerNumericText,
} from "@/lib/sales-partner-commercial-product/ledger-numeric-display";
import { useCspCampaignStats } from "@/components/partners-portal/csp-campaign-stats-client";
import { AipifyLoader } from "@/components/ui/aipify-loader";

export type ApprovedSellerCampaignSummaryLabels = {
  title: string;
  cta: string;
  clicks: string;
  activeCampaigns: string;
  registrations: string;
  paidSales: string;
  paidConversion: string;
  notMeasured: string;
  notCalculable: string;
  unavailable: string;
  statsError: string;
  retry: string;
  merchantUnavailable: string;
};

function formatCount(value: number | null, notMeasured: string): string {
  return value == null ? notMeasured : String(value);
}

function formatConversion(
  conversion: { calculable: boolean; rate: number | null } | null,
  locale: string,
  notCalculable: string,
  notMeasured: string,
): string {
  if (!conversion) return notMeasured;
  if (!conversion.calculable || conversion.rate == null) return notCalculable;
  return ledgerNumericText(formatLedgerPercent(conversion.rate, locale), notCalculable);
}

export function ApprovedSellerCampaignSummary({
  labels,
  locale,
  enabled,
  merchantScope,
  campaignsHref = "/app/sales-partner/links",
}: {
  labels: ApprovedSellerCampaignSummaryLabels;
  locale: string;
  enabled: boolean;
  merchantScope: boolean;
  campaignsHref?: string;
}) {
  const { state, reload } = useCspCampaignStats(enabled && !merchantScope);

  return (
    <section className={AppLayoutClasses.card} aria-labelledby="seller-overview-campaigns">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2
          id="seller-overview-campaigns"
          className="text-lg font-semibold text-[color:var(--aipify-text-primary)]"
        >
          {labels.title}
        </h2>
        <Link
          href={campaignsHref}
          className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)]"
        >
          {labels.cta}
        </Link>
      </div>
      {merchantScope ? (
        <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]">{labels.merchantUnavailable}</p>
      ) : null}
      {!merchantScope && state.phase === "loading" ? (
        <div className="mt-4">
          <AipifyLoader centered />
        </div>
      ) : null}
      {!merchantScope && state.phase === "unavailable" ? (
        <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]">{labels.unavailable}</p>
      ) : null}
      {!merchantScope && state.phase === "error" ? (
        <div className="mt-3 space-y-2">
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.statsError}</p>
          <button
            type="button"
            onClick={reload}
            className="text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
          >
            {labels.retry}
          </button>
        </div>
      ) : null}
      {!merchantScope && state.phase === "ready" ? (
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {[
            [labels.clicks, formatCount(state.stats.clicks, labels.notMeasured)],
            [
              labels.activeCampaigns,
              String(state.stats.links.filter((link) => link.active).length),
            ],
            [labels.registrations, formatCount(state.stats.registrations, labels.notMeasured)],
            [labels.paidSales, formatCount(state.stats.paidSales, labels.notMeasured)],
            [
              labels.paidConversion,
              formatConversion(state.stats.paidConversion, locale, labels.notCalculable, labels.notMeasured),
            ],
          ].map(([label, value]) => (
            <div key={String(label)}>
              <dt className="text-xs font-medium uppercase tracking-wide text-[color:var(--aipify-text-muted)]">
                {label}
              </dt>
              <dd className="mt-1 text-xl font-semibold text-[color:var(--aipify-text-primary)]">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}
