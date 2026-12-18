"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChartNoAxesCombined,
  CircleAlert,
  CircleCheck,
  Users,
  Wallet,
  ShoppingBag,
  Banknote,
} from "lucide-react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import type { DashboardResultsView } from "@/lib/sales-partner-commercial-product/dashboard-results";
import type { Agent2ResultsSummary } from "@/lib/sales-partner-commercial-product/merchant-ledger-contracts";
import {
  COMPANY_SELLER_RESULTS_DEFINITION,
  COMPANY_SELLER_RESULTS_DEFINITION_V1_ALIAS,
  COMPANY_SELLER_RESULTS_DEFINITION_V2_ALIAS,
  type CompanySellerResultRow,
  type CompanySellerResultsContract,
} from "@/lib/sales-partner-commercial-product/company-seller-results-contract";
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

type PeriodId = "30d" | "90d" | "12m" | "all";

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

function moneyMapParts(
  map: Record<string, number> | undefined,
  unverifiedLabel: string,
): string {
  if (!map || typeof map !== "object") return unverifiedLabel;
  const keys = Object.keys(map).filter((c) => /^[A-Z]{3}$/.test(c));
  if (keys.length === 0) return formatMinor(0, null, unverifiedLabel);
  return keys
    .map((currency) => formatMinor(map[currency] ?? 0, currency, unverifiedLabel))
    .join(" · ");
}

function periodBounds(period: PeriodId): { startIso: string | null; endIso: string | null } {
  if (period === "all") return { startIso: null, endIso: null };
  const days = period === "30d" ? 30 : period === "90d" ? 90 : 365;
  const end = new Date();
  const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

function periodStartMs(period: PeriodId): number | null {
  if (period === "all") return null;
  const days = period === "30d" ? 30 : period === "90d" ? 90 : 365;
  return Date.now() - days * 24 * 60 * 60 * 1000;
}

function monthInPeriod(month: string, startMs: number | null): boolean {
  if (startMs == null) return true;
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return false;
  const point = Date.UTC(y, m - 1, 1);
  return point >= startMs;
}

function statusLabel(
  status: CompanySellerResultRow["activeStatus"],
  labels: SalesPartnerCommercialLabels,
): string {
  if (status === "active") return labels.sellersStatusActive;
  if (status === "invited") return labels.sellersStatusInvited;
  if (status === "suspended") return labels.sellersStatusSuspended;
  if (status === "inactive") return labels.sellersStatusInactive;
  return labels.sellersStatusOther;
}

export function SalesPartnerDashboardResultsPanel({ labels }: Props) {
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<DashboardResultsView | null>(null);
  const [summary, setSummary] = useState<Agent2ResultsSummary | null>(null);
  const [sellerOverview, setSellerOverview] = useState<SellerOverviewPayload>(null);
  const [companyResults, setCompanyResults] = useState<CompanySellerResultsContract | null>(
    null,
  );
  const [period, setPeriod] = useState<PeriodId>("30d");

  const load = useCallback(() => {
    setLoading(true);
    void (async () => {
      try {
        const bounds = periodBounds(period);
        const companyQuery = new URLSearchParams();
        if (bounds.startIso) companyQuery.set("periodStart", bounds.startIso);
        if (bounds.endIso) companyQuery.set("periodEnd", bounds.endIso);
        companyQuery.set("limit", "100");
        companyQuery.set("offset", "0");

        const [ledgerRes, companyRes] = await Promise.all([
          fetch(`/api/app/sales-partner/ledger?surface=sales`, {
            credentials: "same-origin",
            cache: "no-store",
          }),
          fetch(`/api/app/sales-partner/company-seller-results?${companyQuery.toString()}`, {
            credentials: "same-origin",
            cache: "no-store",
          }),
        ]);

        const data = (await ledgerRes.json().catch(() => null)) as {
          ok?: boolean;
          results?: DashboardResultsView;
          agent2?: {
            resultsSummary?: Agent2ResultsSummary | null;
            sellerOverview?: SellerOverviewPayload;
          };
        } | null;

        if (!ledgerRes.ok || !data?.ok || !data.results) {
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
        } else {
          setView(data.results);
          setSummary(data.agent2?.resultsSummary ?? null);
          setSellerOverview(data.agent2?.sellerOverview ?? null);
        }

        const companyPayload = (await companyRes.json().catch(() => null)) as {
          ok?: boolean;
          results?: CompanySellerResultsContract;
        } | null;
        const companyBody = companyPayload?.results ?? null;
        const knownDefinition =
          companyBody?.definition === COMPANY_SELLER_RESULTS_DEFINITION ||
          companyBody?.definition === COMPANY_SELLER_RESULTS_DEFINITION_V2_ALIAS ||
          companyBody?.definition === COMPANY_SELLER_RESULTS_DEFINITION_V1_ALIAS;
        if (companyBody && knownDefinition && companyBody.notPersonalSellerOverview === true) {
          setCompanyResults(companyBody);
        } else {
          setCompanyResults(null);
        }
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
        setCompanyResults(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [period]);

  useEffect(() => {
    load();
  }, [load]);

  const unverified = labels.salesHubKpiUnverifiedValue;
  const startMs = periodStartMs(period);

  const filteredSeries = useMemo(() => {
    if (!view || view.kind === "unavailable" || view.kind === "core_pending") return [];
    return view.series.filter((p) => monthInPeriod(p.month, startMs));
  }, [view, startMs]);

  const periods: Array<{ id: PeriodId; label: string }> = [
    { id: "30d", label: labels.resultsPeriod30d },
    { id: "90d", label: labels.resultsPeriod90d },
    { id: "12m", label: labels.resultsPeriod12m },
    { id: "all", label: labels.resultsPeriodAll },
  ];

  const companyUnavailable =
    !companyResults || companyResults.availability === "unavailable" || !companyResults.ok;
  const companyEmptyVerified = companyResults?.availability === "empty_verified";
  const companyPageEmpty =
    !companyUnavailable &&
    !companyEmptyVerified &&
    companyResults?.pageState === "page_empty";
  const companyRows = companyResults?.rows ?? [];
  const programSellerCount =
    companyResults?.programTotals.totalSellers ?? companyResults?.pagination.totalSellers ?? null;
  const sourceFreshnessIso =
    companyResults?.programTotals.sourceFreshnessOccurredAt ??
    companyResults?.programTotals.sourceFreshnessAt ??
    null;

  const structure = (() => {
    if (loading || !view) {
      return (
        <div className="flex min-h-10 items-center justify-center py-2">
          <AipifyLoader size="xs" centered={false} showActivePulse={false} />
        </div>
      );
    }

    const earned = primaryFromMap(summary?.earnedCommissionMinorByCurrency);
    const paid = primaryFromMap(summary?.paidSettlementMinorByCurrency);
    const currency = view.kpis.currency ?? earned.currency ?? paid.currency;
    const verifiedEmpty = view.kind === "empty";
    const unavailable = view.kind === "unavailable" || view.kind === "core_pending";

    const salesCount = unavailable
      ? null
      : verifiedEmpty
        ? 0
        : view.kpis.confirmedSalesCount;
    const revenue = unavailable
      ? null
      : verifiedEmpty
        ? 0
        : view.kpis.netRevenueMinor;
    const commission = unavailable
      ? null
      : summary
        ? earned.amount
        : view.kpis.commissionEarnedMinor;
    const paidAmount = unavailable ? null : verifiedEmpty ? 0 : paid.amount;

    const maxRevenue = Math.max(1, ...filteredSeries.map((p) => p.revenueMinor));

    return (
      <div className="space-y-5">
        {view.kind === "unavailable" ? (
          <p className="inline-flex items-center gap-2 text-sm text-[#64748B]" role="status">
            <CircleAlert className="h-4 w-4 text-[#B45309]" aria-hidden />
            <span>
              {labels.loadAreaFailed.replace("{area}", labels.resultsTitle)}{" "}
              <button type="button" className="font-medium text-[#7950DF] underline" onClick={() => load()}>
                {labels.retry}
              </button>
            </span>
          </p>
        ) : null}
        {view.kind === "core_pending" ? (
          <p className="inline-flex items-center gap-2 text-sm text-[#64748B]" role="status">
            <CircleAlert className="h-4 w-4 text-[#B45309]" aria-hidden />
            <span>{labels.resultsCorePending}</span>
          </p>
        ) : null}
        {verifiedEmpty ? (
          <p className="inline-flex items-center gap-2 text-sm text-[#64748B]" role="status">
            <CircleCheck className="h-4 w-4 text-[#179B61]" aria-hidden />
            <span>{labels.resultsEmptyVerified}</span>
          </p>
        ) : null}

        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label={labels.resultsPeriodLabel}
        >
          {periods.map((p) => {
            const selected = p.id === period;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`inline-flex min-h-9 items-center rounded-xl px-3 text-sm font-medium ${
                  selected
                    ? "border-2 border-[#16A34A] bg-white text-[#172033]"
                    : "border border-[#E0E3EB] bg-white text-[#172033]"
                }`}
                aria-pressed={selected}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            icon={<ShoppingBag className="h-4 w-4" aria-hidden />}
            label={labels.resultsKpiRevenue}
            value={formatMinor(revenue, currency, unverified)}
            hint={unavailable ? unverified : undefined}
          />
          <KpiCard
            icon={<ChartNoAxesCombined className="h-4 w-4" aria-hidden />}
            label={labels.resultsKpiSales}
            value={formatCount(salesCount, unverified)}
            hint={unavailable ? unverified : undefined}
          />
          <KpiCard
            icon={<Wallet className="h-4 w-4" aria-hidden />}
            label={labels.resultsKpiCommission}
            value={formatMinor(commission, currency, unverified)}
            hint={unavailable ? unverified : undefined}
          />
          <KpiCard
            icon={<Banknote className="h-4 w-4" aria-hidden />}
            label={labels.resultsKpiPaid}
            value={formatMinor(paidAmount, paid.currency ?? currency, unverified)}
            hint={unavailable ? unverified : undefined}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <KpiCard
            icon={<CircleAlert className="h-4 w-4" aria-hidden />}
            label={labels.salesHubKpiPendingQualification}
            value={formatCount(
              unavailable ? null : (summary?.pendingQualificationCount ?? (verifiedEmpty ? 0 : null)),
              unverified,
            )}
          />
          <KpiCard
            icon={<CircleCheck className="h-4 w-4" aria-hidden />}
            label={labels.salesHubKpiReadyForSettlement}
            value={formatCount(
              unavailable ? null : (summary?.readySettlementCount ?? (verifiedEmpty ? 0 : null)),
              unverified,
            )}
          />
        </div>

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
          {filteredSeries.length > 0 ? (
            <>
              <div className="flex h-60 items-end gap-2 overflow-x-auto pb-1">
                {filteredSeries.map((point) => (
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
                    {filteredSeries.map((point) => (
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
            </>
          ) : (
            <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-[#DDD6FE] bg-[#F0EAFE] px-4 text-center text-sm text-[#64748B]">
              {labels.resultsNoDemoChart}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E0E3EB] px-3 py-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7950DF]">
                <Users className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#172033]">{labels.resultsSellerResultsTitle}</p>
                <p className="text-xs text-[#64748B]">{labels.resultsSellerResultsSubtitle}</p>
              </div>
            </div>
            {!companyUnavailable && companyResults ? (
              <p className="text-xs text-[#64748B]">
                {labels.resultsSellerProgramTotal.replace(
                  "{count}",
                  formatCount(programSellerCount, unverified),
                )}
              </p>
            ) : null}
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E0E3EB] text-xs text-[#64748B]">
                  <th className="px-2 py-2 font-medium">{labels.resultsSellerColSeller}</th>
                  <th className="px-2 py-2 font-medium">{labels.resultsSellerColStatus}</th>
                  <th className="px-2 py-2 font-medium">{labels.resultsSellerColConfirmed}</th>
                  <th className="px-2 py-2 font-medium">{labels.resultsSellerColEligible}</th>
                  <th className="px-2 py-2 font-medium">{labels.resultsSellerColRevenue}</th>
                  <th className="px-2 py-2 font-medium">{labels.resultsSellerColPending}</th>
                  <th className="px-2 py-2 font-medium">{labels.resultsSellerColCommission}</th>
                  <th className="px-2 py-2 font-medium">{labels.resultsSellerColSettled}</th>
                </tr>
              </thead>
              <tbody>
                {companyUnavailable ? (
                  <tr>
                    <td colSpan={8} className="px-2 py-4 text-sm text-[#64748B]">
                      {labels.resultsSellerResultsUnavailable}
                    </td>
                  </tr>
                ) : companyEmptyVerified ? (
                  <tr>
                    <td colSpan={8} className="px-2 py-4 text-sm text-[#64748B]">
                      {labels.resultsSellerEmptyVerified}
                    </td>
                  </tr>
                ) : companyPageEmpty || companyRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-2 py-4 text-sm text-[#64748B]">
                      {labels.resultsSellerPageEmpty}
                    </td>
                  </tr>
                ) : (
                  companyRows.map((row) => {
                    const pending = primaryFromMap(row.commissionPendingMinorByCurrency);
                    const earnedRow = primaryFromMap(row.commissionEarnedMinorByCurrency);
                    const settled = primaryFromMap(row.commissionSettledMinorByCurrency);
                    // Core always returns null displayName — never show user id/email as name.
                    const sellerLabel = row.displayName?.trim() || unverified;
                    return (
                      <tr key={row.sellerMembershipId} className="border-t border-[#E0E3EB]">
                        <td className="px-2 py-2 text-[#172033]">
                          <span className="block">{sellerLabel}</span>
                          {row.orphanMembership ? (
                            <span className="mt-0.5 block text-xs text-[#B45309]">
                              {labels.resultsSellerOrphan}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-2 py-2 text-xs text-[#64748B]">
                          {statusLabel(row.activeStatus, labels)}
                        </td>
                        <td className="px-2 py-2 tabular-nums text-[#172033]">
                          {formatCount(row.confirmedSalesCount, unverified)}
                        </td>
                        <td className="px-2 py-2 tabular-nums text-[#172033]">
                          {formatCount(row.eligibleSalesCount, unverified)}
                        </td>
                        <td className="px-2 py-2 tabular-nums text-[#172033]">
                          {moneyMapParts(row.netEligibleMinorByCurrency, unverified)}
                        </td>
                        <td className="px-2 py-2 tabular-nums text-[#172033]">
                          {formatMinor(pending.amount, pending.currency, unverified)}
                        </td>
                        <td className="px-2 py-2 tabular-nums text-[#172033]">
                          {formatMinor(earnedRow.amount, earnedRow.currency, unverified)}
                        </td>
                        <td className="px-2 py-2 tabular-nums text-[#172033]">
                          {formatMinor(settled.amount, settled.currency, unverified)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {sourceFreshnessIso ? (
            <p className="mt-2 text-xs text-[#64748B]">
              {labels.resultsSellerFreshness.replace(
                "{time}",
                new Date(sourceFreshnessIso).toLocaleString(displayLocale()),
              )}
            </p>
          ) : null}
          {sellerOverview ? (
            <p className="mt-2 text-xs text-[#64748B]">
              {labels.resultsSellerOverviewBody
                .replace(
                  "{events}",
                  formatCount(
                    Array.isArray(sellerOverview.events) ? sellerOverview.events.length : null,
                    unverified,
                  ),
                )
                .replace(
                  "{settlements}",
                  formatCount(
                    Array.isArray(sellerOverview.settlements)
                      ? sellerOverview.settlements.length
                      : null,
                    unverified,
                  ),
                )}
            </p>
          ) : null}
        </div>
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
            {structure}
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

function KpiCard({
  label,
  value,
  icon,
  hint,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-[#E0E3EB] px-3 py-3">
      <div className="flex items-start gap-2">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7950DF]">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-xs text-[#64748B]">{label}</p>
          <p className="mt-1 truncate text-xl font-semibold tabular-nums text-[#172033]">{value}</p>
          {hint ? <p className="mt-0.5 text-[11px] text-[#64748B]">{hint}</p> : null}
        </div>
      </div>
    </div>
  );
}
