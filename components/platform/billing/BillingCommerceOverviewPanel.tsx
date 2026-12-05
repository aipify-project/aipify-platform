"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import type { BillingCommerceCenterPayload } from "@/lib/platform/billing-commerce-center/types";
import { PlatformLayoutClasses, PlatformStatusToneClasses } from "@/lib/design";
import { formatEconomyCount, type EconomyPhrases } from "@/lib/platform/economy-display";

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

export function BillingCommerceOverviewPanel({ labels }: BillingCommerceOverviewPanelProps) {
  const [center, setCenter] = useState<BillingCommerceCenterPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/platform/billing/commerce-center?section=overview");
    if (res.ok) setCenter((await res.json()) as BillingCommerceCenterPayload);
    else setCenter(null);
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
  const unavailable = labels.economy?.unavailable ?? "—";
  const countText = (value: unknown) => {
    if (value === null || value === undefined || value === "") return unavailable;
    const formatted = formatEconomyCount(value as number | string, locale);
    return formatted.state === "value" ? formatted.text : unavailable;
  };
  const overdueRaw = stats.overdue_customers;
  const overdueNumber = typeof overdueRaw === "number" ? overdueRaw : Number(overdueRaw);
  const followUpTitle = labels.followUpTitle ?? labels.relatedOperations;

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
              <OverviewStat label={labels.primaryKpis.revenue} value={unavailable} />
              <OverviewStat label={labels.primaryKpis.mrr} value={unavailable} />
              <OverviewStat label={labels.primaryKpis.arr} value={unavailable} />
              <OverviewStat label={labels.primaryKpis.payingCustomers} value={unavailable} />
              <OverviewStat
                label={labels.primaryKpis.outstandingInvoices}
                value={countText(stats.open_invoices)}
              />
              <OverviewStat label={labels.primaryKpis.receivedPayments} value={unavailable} />
            </dl>
            <p className="text-xs text-slate-500">{labels.primaryKpis.unknownNote}</p>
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
