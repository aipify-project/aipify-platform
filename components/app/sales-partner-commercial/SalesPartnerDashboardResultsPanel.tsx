"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChartNoAxesCombined, CircleAlert, CircleCheck } from "lucide-react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import type { DashboardResultsView } from "@/lib/sales-partner-commercial-product/dashboard-results";
import type { Agent2ResultsSummary } from "@/lib/sales-partner-commercial-product/merchant-ledger-contracts";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";
import {
  formatLedgerCount,
  formatLedgerMoneyMinor,
  ledgerNumericText,
} from "@/lib/sales-partner-commercial-product/ledger-numeric-display";

type SellerOverviewPayload = {
  definition?: string;
  membershipId?: string | null;
  events?: unknown[];
  settlements?: unknown[];
} | null;

type Props = { labels: SalesPartnerCommercialLabels };

function displayLocale(): string {
  if (typeof navigator !== "undefined" && navigator.language) return navigator.language;
  return "en";
}

function formatMinor(
  amount: number | null,
  currency: string | null,
  unverifiedLabel: string,
): string {
  return ledgerNumericText(
    formatLedgerMoneyMinor(amount, currency, displayLocale()),
    unverifiedLabel,
  );
}

function formatCount(value: number | null, unverifiedLabel: string): string {
  return ledgerNumericText(formatLedgerCount(value), unverifiedLabel);
}

function primaryFromMap(map: Record<string, number> | undefined): {
  currency: string | null;
  amount: number | null;
} {
  if (!map || typeof map !== "object") return { currency: null, amount: null };
  const keys = Object.keys(map).filter((c) => /^[A-Z]{3}$/.test(c));
  if (keys.length === 0) return { currency: null, amount: 0 };
  const currency = keys[0]!;
  return { currency, amount: map[currency] ?? 0 };
}

export function SalesPartnerDashboardResultsPanel({ labels }: Props) {
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<DashboardResultsView | null>(null);
  const [summary, setSummary] = useState<Agent2ResultsSummary | null>(null);
  const [sellerOverview, setSellerOverview] = useState<SellerOverviewPayload>(null);

  const load = useCallback(() => {
    setLoading(true);
    void (async () => {
      try {
        const res = await fetch(`/api/app/sales-partner/ledger?surface=sales`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          results?: DashboardResultsView;
          agent2?: {
            resultsSummary?: Agent2ResultsSummary | null;
            sellerOverview?: SellerOverviewPayload;
          };
        } | null;
        if (!res.ok || !data?.ok || !data.results) {
          setView({
            kind: "unavailable",
            notice: "results_unavailable",
            kpis: {
              confirmedSalesCount: null,
              netRevenueMinor: null,
              commissionEarnedMinor: null,
              currency: null,
            },
            series: [],
          });
          setSummary(null);
          setSellerOverview(null);
          return;
        }
        setView(data.results);
        setSummary(data.agent2?.resultsSummary ?? null);
        setSellerOverview(data.agent2?.sellerOverview ?? null);
      } catch {
        setView({
          kind: "unavailable",
          notice: "results_unavailable",
          kpis: {
            confirmedSalesCount: null,
            netRevenueMinor: null,
            commissionEarnedMinor: null,
            currency: null,
          },
          series: [],
        });
        setSummary(null);
        setSellerOverview(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const body = (() => {
    if (loading || !view) {
      return (
        <div className="flex min-h-24 items-center justify-center">
          <AipifyLoader centered />
        </div>
      );
    }
    if (view.kind === "unavailable") {
      return (
        <p className="text-sm text-[#64748B]" role="status">
          {labels.loadAreaFailed.replace("{area}", labels.resultsTitle)}{" "}
          <button type="button" className="font-medium text-[#7950DF] underline" onClick={() => load()}>
            {labels.retry}
          </button>
        </p>
      );
    }
    if (view.kind === "core_pending") {
      return (
        <div className="space-y-2 text-sm text-[#64748B]">
          <p className="inline-flex items-center gap-2">
            <CircleAlert className="h-4 w-4 text-[#B45309]" aria-hidden />
            <span>{labels.resultsCorePending}</span>
          </p>
          <p>{labels.opsSalesUnavailable}</p>
        </div>
      );
    }
    if (view.kind === "empty") {
      return (
        <div className="space-y-3">
          <p className="inline-flex items-center gap-2 text-sm text-[#64748B]">
            <CircleCheck className="h-4 w-4 text-[#179B61]" aria-hidden />
            <span>{labels.resultsEmptyVerified}</span>
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <KpiCard
              label={labels.resultsKpiSales}
              value={formatCount(0, labels.salesHubKpiUnverifiedValue)}
            />
            <KpiCard
              label={labels.resultsKpiRevenue}
              value={formatMinor(0, view.kpis.currency, labels.salesHubKpiUnverifiedValue)}
            />
            <KpiCard
              label={labels.resultsKpiCommission}
              value={formatMinor(0, view.kpis.currency, labels.salesHubKpiUnverifiedValue)}
            />
          </div>
        </div>
      );
    }

    const unverified = labels.salesHubKpiUnverifiedValue;
    const earned = primaryFromMap(summary?.earnedCommissionMinorByCurrency);
    const paid = primaryFromMap(summary?.paidSettlementMinorByCurrency);
    const currency = view.kpis.currency ?? earned.currency ?? paid.currency;
    const maxRevenue = Math.max(1, ...view.series.map((p) => p.revenueMinor));
    const sellerEventCount = Array.isArray(sellerOverview?.events)
      ? sellerOverview!.events!.length
      : null;
    const sellerSettlementCount = Array.isArray(sellerOverview?.settlements)
      ? sellerOverview!.settlements!.length
      : null;

    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <KpiCard
            label={labels.resultsKpiSales}
            value={formatCount(view.kpis.confirmedSalesCount, unverified)}
          />
          <KpiCard
            label={labels.resultsKpiRevenue}
            value={formatMinor(view.kpis.netRevenueMinor, currency, unverified)}
          />
          <KpiCard
            label={labels.resultsKpiCommission}
            value={formatMinor(
              summary ? earned.amount : view.kpis.commissionEarnedMinor,
              currency,
              unverified,
            )}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <KpiCard
            label={labels.salesHubKpiPaidInPeriod}
            value={formatMinor(paid.amount, paid.currency ?? currency, unverified)}
          />
          <KpiCard
            label={labels.salesHubKpiPendingQualification}
            value={formatCount(summary?.pendingQualificationCount ?? null, unverified)}
          />
          <KpiCard
            label={labels.salesHubKpiReadyForSettlement}
            value={formatCount(summary?.readySettlementCount ?? null, unverified)}
          />
        </div>

        {sellerOverview ? (
          <div className="rounded-xl border border-[#E0E3EB] px-3 py-3">
            <p className="text-xs font-medium text-[#64748B]">{labels.resultsSellerOverviewTitle}</p>
            <p className="mt-1 text-sm text-[#172033]">
              {labels.resultsSellerOverviewBody
                .replace("{events}", formatCount(sellerEventCount, unverified))
                .replace("{settlements}", formatCount(sellerSettlementCount, unverified))}
            </p>
          </div>
        ) : null}

        {view.series.length > 0 ? (
          <div className="space-y-2" role="img" aria-label={labels.resultsChartLabel}>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-[#7950DF]" aria-hidden />
                {labels.resultsLegendRevenue}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-[#179B61]" aria-hidden />
                {labels.resultsLegendCommission}
              </span>
            </div>
            <div className="flex h-60 items-end gap-2 overflow-x-auto pb-1">
              {view.series.map((point) => (
                <div key={point.month} className="flex min-w-[3rem] flex-1 flex-col items-center gap-1">
                  <div className="flex h-48 w-full items-end justify-center gap-1">
                    <div
                      className="w-3 rounded-t bg-[#7950DF]"
                      style={{ height: `${Math.max(4, (point.revenueMinor / maxRevenue) * 100)}%` }}
                      title={formatMinor(point.revenueMinor, point.currency, unverified)}
                    />
                    <div
                      className="w-3 rounded-t bg-[#179B61]"
                      style={{
                        height: `${Math.max(4, (point.commissionMinor / maxRevenue) * 100)}%`,
                      }}
                      title={formatMinor(point.commissionMinor, point.currency, unverified)}
                    />
                  </div>
                  <span className="text-[10px] tabular-nums text-[#64748B]">{point.month}</span>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs text-[#64748B]">
                <caption className="sr-only">{labels.resultsChartLabel}</caption>
                <thead>
                  <tr>
                    <th className="px-2 py-1 font-medium">{labels.resultsColMonth}</th>
                    <th className="px-2 py-1 font-medium">{labels.resultsLegendRevenue}</th>
                    <th className="px-2 py-1 font-medium">{labels.resultsLegendCommission}</th>
                  </tr>
                </thead>
                <tbody>
                  {view.series.map((point) => (
                    <tr key={`row-${point.month}`} className="border-t border-[#E0E3EB]">
                      <td className="px-2 py-1 tabular-nums">{point.month}</td>
                      <td className="px-2 py-1 tabular-nums">
                        {formatMinor(point.revenueMinor, point.currency, unverified)}
                      </td>
                      <td className="px-2 py-1 tabular-nums">
                        {formatMinor(point.commissionMinor, point.currency, unverified)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#64748B]">{labels.resultsNoDemoChart}</p>
        )}
      </div>
    );
  })();

  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-[#E0E3EB] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
            <ChartNoAxesCombined className="h-[18px] w-[18px]" aria-hidden />
          </span>
          <div className="min-w-0 flex-1 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#172033]">{labels.resultsTitle}</h2>
              <p className="mt-1 text-sm text-[#64748B]">{labels.resultsSubtitle}</p>
            </div>
            {body}
            <div className="flex flex-wrap gap-2">
              <Link
                href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sales`}
                className="inline-flex min-h-10 items-center rounded-xl bg-[#7950DF] px-3 text-sm font-semibold text-white"
              >
                {labels.resultsOpenSales}
              </Link>
              <Link
                href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/marketing`}
                className="inline-flex min-h-10 items-center rounded-xl border border-[#E0E3EB] px-3 text-sm font-medium text-[#172033]"
              >
                {labels.resultsOpenMarketing}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function KpiCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#E0E3EB] px-3 py-3">
      <p className="text-xs text-[#64748B]">{label}</p>
      <p className="mt-1 truncate text-xl font-semibold tabular-nums text-[#172033]">{value}</p>
    </div>
  );
}
