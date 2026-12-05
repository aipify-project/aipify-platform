"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { FinanceCashSeriesChart } from "@/components/platform/billing/FinanceCashSeriesChart";
import { formatAppMoney } from "@/lib/commercial-packages/format-app-money";
import type { BillingCommerceCenterPayload } from "@/lib/platform/billing-commerce-center/types";
import { PlatformLayoutClasses, PlatformStatusToneClasses } from "@/lib/design";
import { formatEconomyCount, type EconomyPhrases } from "@/lib/platform/economy-display";
import {
  PLATFORM_FINANCE_MRR_SNAPSHOT_NOTE,
  formatCurrencyMapDisplay,
  type PlatformFinanceMrrPayload,
  type PlatformFinanceSeriesPayload,
} from "@/lib/platform-portal/finance-metrics-contract";
import { TrendingUp } from "lucide-react";

type SalesPayload = {
  total?: number;
  grossByCurrency?: Record<string, number>;
  rows?: Array<{
    organizationId?: string | null;
    productKey?: string | null;
    productLabel?: string | null;
    amountMajor?: number | null;
    currency?: string | null;
  }>;
};

type BillingCommerceOverviewPanelProps = {
  labels: {
    title: string;
    subtitle: string;
    principle: string;
    privacyNote: string;
    loading: string;
    empty: string;
    openModule: string;
    overview: string;
    stats: string;
    modules: Record<string, string>;
    moduleDescriptions: Record<string, string>;
    relatedOperations: string;
    relatedLinks: Record<string, string>;
    overviewStats: Record<string, string>;
    primaryKpis?: {
      revenue: string;
      mrr: string;
      arr: string;
      payingCustomers: string;
      outstandingInvoices: string;
      receivedPayments: string;
      secondaryHeading: string;
      unknownNote: string;
      productBreakdown?: string;
      grossCollectedHint?: string;
      openSales?: string;
      cashSeriesTitle?: string;
      cashSeriesHint?: string;
      cashSeriesPeriod?: string;
      mrrChartUnavailableHint?: string;
      mrrDefinitionHint?: string;
      mrrSeriesTitle?: string;
      mrrSeriesHint?: string;
      arrSeriesTitle?: string;
      arrSeriesHint?: string;
      verifiedZeroLabel?: string;
    };
    sections: {
      finance: string;
      customers: string;
      product: string;
      sellers: string;
      customersHint: string;
      productHint: string;
      sellersHint: string;
    };
    followUpTitle?: string;
    locale?: string;
    economy?: EconomyPhrases;
  };
};

function OverviewStat({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string;
  tone?: keyof typeof PlatformStatusToneClasses;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(32,35,54,0.04),0_8px_24px_rgba(32,35,54,0.05)] sm:p-5 dark:border-slate-700 dark:bg-slate-950/40">
      <dt className="text-xs font-semibold tracking-wide text-slate-500">{label}</dt>
      <dd className={`mt-1.5 text-2xl font-semibold ${PlatformStatusToneClasses[tone]}`}>{value}</dd>
    </div>
  );
}

function formatGrossByCurrency(
  gross: Record<string, number> | undefined,
  locale: string,
  unavailable: string,
): string {
  if (!gross || Object.keys(gross).length === 0) return unavailable;
  const parts = Object.entries(gross)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, amount]) => formatAppMoney(amount, currency, locale))
    .filter(Boolean) as string[];
  return parts.length > 0 ? parts.join(" · ") : unavailable;
}

export function BillingCommerceOverviewPanel({ labels }: BillingCommerceOverviewPanelProps) {
  const [center, setCenter] = useState<BillingCommerceCenterPayload | null>(null);
  const [sales, setSales] = useState<SalesPayload | null>(null);
  const [financeMrr, setFinanceMrr] = useState<PlatformFinanceMrrPayload | null>(null);
  const [cashSeries, setCashSeries] = useState<PlatformFinanceSeriesPayload | null>(null);
  const [mrrSeries, setMrrSeries] = useState<PlatformFinanceSeriesPayload | null>(null);
  const [arrSeries, setArrSeries] = useState<PlatformFinanceSeriesPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [centerRes, salesRes, mrrRes, seriesRes, mrrSeriesRes, arrSeriesRes] = await Promise.all([
      fetch("/api/platform/billing/commerce-center?section=overview"),
      fetch("/api/platform/billing/sales?limit=100"),
      fetch("/api/platform/billing/finance-metrics?view=mrr"),
      fetch(
        "/api/platform/billing/finance-metrics?view=series&metric=gross_collected_cash&grain=month",
      ),
      fetch("/api/platform/billing/finance-metrics?view=series&metric=mrr&grain=month"),
      fetch("/api/platform/billing/finance-metrics?view=series&metric=arr&grain=month"),
    ]);
    if (centerRes.ok) setCenter((await centerRes.json()) as BillingCommerceCenterPayload);
    else setCenter(null);
    if (salesRes.ok) setSales((await salesRes.json()) as SalesPayload);
    else setSales(null);
    if (mrrRes.ok) setFinanceMrr((await mrrRes.json()) as PlatformFinanceMrrPayload);
    else setFinanceMrr(null);
    if (seriesRes.ok) setCashSeries((await seriesRes.json()) as PlatformFinanceSeriesPayload);
    else setCashSeries(null);
    if (mrrSeriesRes.ok) setMrrSeries((await mrrSeriesRes.json()) as PlatformFinanceSeriesPayload);
    else setMrrSeries(null);
    if (arrSeriesRes.ok) setArrSeries((await arrSeriesRes.json()) as PlatformFinanceSeriesPayload);
    else setArrSeries(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <AipifyLoader centered />
        <span className="sr-only">{labels.loading}</span>
      </div>
    );
  }

  if (!center?.found) {
    return <p className={`text-sm ${PlatformStatusToneClasses.negative}`}>{labels.empty}</p>;
  }

  const stats = center.stats ?? {};
  const locale = labels.locale ?? "en";
  const unavailable = labels.economy?.unavailable ?? "Unavailable";
  const countText = (value: unknown) => {
    if (value === null || value === undefined || value === "") return unavailable;
    const formatted = formatEconomyCount(value as number | string, locale);
    return formatted.state === "value" ? formatted.text : unavailable;
  };
  const overdueRaw = stats.overdue_customers;
  const overdueNumber = typeof overdueRaw === "number" ? overdueRaw : Number(overdueRaw);
  const followUpTitle = labels.followUpTitle ?? labels.relatedOperations;

  const grossText = formatGrossByCurrency(sales?.grossByCurrency, locale, unavailable);
  const mrrText = financeMrr
    ? formatCurrencyMapDisplay(
        financeMrr.mrrByCurrency,
        financeMrr.mrrState,
        unavailable,
        (amount, currency) => formatAppMoney(amount, currency, locale),
      )
    : unavailable;
  const arrText = financeMrr
    ? formatCurrencyMapDisplay(
        financeMrr.arrByCurrency,
        financeMrr.mrrState,
        unavailable,
        (amount, currency) => formatAppMoney(amount, currency, locale),
      )
    : unavailable;
  const receivedPayments =
    typeof sales?.total === "number"
      ? countText(sales.total)
      : Array.isArray(sales?.rows)
        ? countText(sales.rows.length)
        : unavailable;
  const payingOrgs = new Set(
    (sales?.rows ?? [])
      .map((row) => row.organizationId)
      .filter((id): id is string => typeof id === "string" && id.length > 0),
  );
  const payingCustomers =
    payingOrgs.size > 0 ? countText(payingOrgs.size) : sales ? countText(0) : unavailable;

  const productTotals = new Map<string, { label: string; amount: number; currency: string; count: number }>();
  for (const row of sales?.rows ?? []) {
    if (row.amountMajor == null || !row.currency) continue;
    const key = row.productKey ?? row.productLabel ?? "unknown";
    const label = row.productLabel ?? row.productKey ?? unavailable;
    const existing = productTotals.get(key);
    if (existing && existing.currency === row.currency.toUpperCase()) {
      existing.amount += row.amountMajor;
      existing.count += 1;
    } else if (!existing) {
      productTotals.set(key, {
        label,
        amount: row.amountMajor,
        currency: row.currency.toUpperCase(),
        count: 1,
      });
    }
  }

  return (
    <div className="space-y-5 lg:space-y-6">
      <header className={PlatformLayoutClasses.pageHeader}>
        <h1 className={PlatformLayoutClasses.pageTitle}>{labels.overview}</h1>
        <p className={PlatformLayoutClasses.pageSubtitle}>{labels.subtitle}</p>
      </header>

      <section aria-label={labels.stats} className="space-y-3">
        {labels.primaryKpis ? (
          <>
            <dl className={PlatformLayoutClasses.metricGrid}>
              <OverviewStat label={labels.primaryKpis.revenue} value={grossText} />
              <OverviewStat label={labels.primaryKpis.mrr} value={mrrText} />
              <OverviewStat label={labels.primaryKpis.arr} value={arrText} />
              <OverviewStat label={labels.primaryKpis.payingCustomers} value={payingCustomers} />
              <OverviewStat
                label={labels.primaryKpis.outstandingInvoices}
                value={countText(stats.open_invoices)}
              />
              <OverviewStat label={labels.primaryKpis.receivedPayments} value={receivedPayments} />
            </dl>
            <p className="text-xs text-slate-500">
              {labels.primaryKpis.grossCollectedHint ?? labels.primaryKpis.unknownNote}
            </p>
            {financeMrr?.mrrDefinition || labels.primaryKpis.mrrDefinitionHint ? (
              <p className="text-xs text-slate-500">
                {financeMrr?.mrrDefinition ?? labels.primaryKpis.mrrDefinitionHint}
              </p>
            ) : null}
            <FinanceCashSeriesChart
              series={cashSeries}
              locale={locale}
              unavailable={unavailable}
              title={labels.primaryKpis.cashSeriesTitle ?? "Gross collected (cash) by month"}
              hint={
                labels.primaryKpis.cashSeriesHint ??
                "Confirmed cash collections only. Not accounting revenue. Currencies stay separate."
              }
              periodLabel={labels.primaryKpis.cashSeriesPeriod ?? "Period"}
              verifiedZeroLabel={labels.primaryKpis.verifiedZeroLabel ?? "0"}
            />
            <div className="flex items-start gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: "#F0EAFE" }}
                aria-hidden
              >
                <TrendingUp className="h-5 w-5 text-[#7C3AED]" />
              </div>
              <div className="min-w-0 flex-1 space-y-4">
                <FinanceCashSeriesChart
                  series={mrrSeries}
                  locale={locale}
                  unavailable={
                    mrrSeries?.reason === "historical_mrr_snapshots_missing_in_range" ||
                    mrrSeries?.reason === "historical_mrr_snapshots_not_persisted"
                      ? (labels.primaryKpis.mrrChartUnavailableHint ?? unavailable)
                      : unavailable
                  }
                  title={labels.primaryKpis.mrrSeriesTitle ?? "MRR by month"}
                  hint={
                    labels.primaryKpis.mrrSeriesHint ?? PLATFORM_FINANCE_MRR_SNAPSHOT_NOTE
                  }
                  periodLabel={labels.primaryKpis.cashSeriesPeriod ?? "Period"}
                  verifiedZeroLabel={labels.primaryKpis.verifiedZeroLabel ?? "0"}
                />
                <FinanceCashSeriesChart
                  series={arrSeries}
                  locale={locale}
                  unavailable={
                    arrSeries?.reason === "historical_mrr_snapshots_missing_in_range" ||
                    arrSeries?.reason === "historical_mrr_snapshots_not_persisted"
                      ? (labels.primaryKpis.mrrChartUnavailableHint ?? unavailable)
                      : unavailable
                  }
                  title={labels.primaryKpis.arrSeriesTitle ?? "ARR by month"}
                  hint={
                    labels.primaryKpis.arrSeriesHint ?? PLATFORM_FINANCE_MRR_SNAPSHOT_NOTE
                  }
                  periodLabel={labels.primaryKpis.cashSeriesPeriod ?? "Period"}
                  verifiedZeroLabel={labels.primaryKpis.verifiedZeroLabel ?? "0"}
                />
              </div>
            </div>
            {productTotals.size > 0 ? (
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
                <h2 className="text-sm font-semibold text-slate-900">
                  {labels.primaryKpis.productBreakdown ?? "Revenue by product"}
                </h2>
                <ul className="mt-3 space-y-2 text-sm text-slate-700">
                  {Array.from(productTotals.values()).map((item) => (
                    <li key={`${item.label}-${item.currency}`} className="flex flex-wrap justify-between gap-2">
                      <span>
                        {item.label} · {countText(item.count)}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatAppMoney(item.amount, item.currency, locale) ?? unavailable}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/platform/billing/sales"
                  className="mt-3 inline-flex text-sm font-medium text-violet-700 underline-offset-2 hover:underline"
                >
                  {labels.primaryKpis.openSales ?? labels.modules.licensePurchases ?? labels.openModule}
                </Link>
              </div>
            ) : null}
            <h2 className="pt-2 text-sm font-semibold text-slate-800">
              {labels.primaryKpis.secondaryHeading}
            </h2>
          </>
        ) : null}
        <dl className={PlatformLayoutClasses.metricGrid}>
          <OverviewStat
            label={labels.overviewStats.activeCustomers}
            value={countText(stats.active_customers)}
            tone="positive"
          />
          <OverviewStat
            label={labels.overviewStats.overdueCustomers}
            value={countText(overdueRaw)}
            tone={Number.isFinite(overdueNumber) && overdueNumber > 0 ? "warning" : "neutral"}
          />
          <OverviewStat
            label={labels.overviewStats.openInvoices}
            value={countText(stats.open_invoices)}
          />
          <OverviewStat
            label={labels.overviewStats.draftCheckouts}
            value={countText(stats.checkout_sessions)}
          />
        </dl>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-base font-semibold text-slate-900">{followUpTitle}</h2>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/platform/billing/payment-operations"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            {labels.relatedLinks.paymentOperations}
          </Link>
          <Link
            href="/platform/billing/sales"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            {labels.modules.licensePurchases ?? labels.openModule}
          </Link>
          <Link
            href="/platform/billing/invoices"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            {labels.modules.invoices ?? labels.openModule}
          </Link>
          <Link
            href="/platform/product/business-packs"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            {labels.economy?.seeProductCatalog ?? labels.openModule}
          </Link>
          <Link
            href="/platform/sellers/attribution"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            {labels.modules.growthPartnerAttribution ?? labels.openModule}
          </Link>
        </div>
      </section>

      <p className="text-xs text-slate-500">{center.privacy_note ?? labels.privacyNote}</p>
    </div>
  );
}
