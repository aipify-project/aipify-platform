/**
 * Results tab presentation — Core ledger only.
 * Charts render only from verified monthly series; never demo fixtures.
 * Sales Commission Center (Agent 4) owns conversion/settlement readers.
 */

import type { MerchantLedgerStatus } from "./merchant-ledger-status";

export type DashboardResultsMonthPoint = {
  /** ISO month key YYYY-MM */
  month: string;
  revenueMinor: number;
  commissionMinor: number;
  currency: string;
};

export type DashboardResultsKpis = {
  confirmedSalesCount: number | null;
  netRevenueMinor: number | null;
  commissionEarnedMinor: number | null;
  currency: string | null;
};

export type DashboardResultsView =
  | {
      kind: "core_pending";
      notice: "sales_commission_center_readers_pending";
      kpis: DashboardResultsKpis;
      series: [];
    }
  | {
      kind: "empty";
      notice: "results_empty_verified";
      kpis: DashboardResultsKpis;
      series: [];
    }
  | {
      kind: "populated";
      notice: "results_from_core";
      kpis: DashboardResultsKpis;
      series: DashboardResultsMonthPoint[];
    }
  | {
      kind: "unavailable";
      notice: "results_unavailable";
      kpis: DashboardResultsKpis;
      series: [];
    };

const emptyKpis = (): DashboardResultsKpis => ({
  confirmedSalesCount: null,
  netRevenueMinor: null,
  commissionEarnedMinor: null,
  currency: null,
});

/** Map merchant ledger surface statuses into Results tab honesty states. */
export function buildDashboardResultsView(input: {
  sales: MerchantLedgerStatus;
  commissions: MerchantLedgerStatus;
  /** Monthly series only when Core provides real points — never fixtures. */
  series?: DashboardResultsMonthPoint[] | null;
  kpis?: Partial<DashboardResultsKpis> | null;
}): DashboardResultsView {
  if (input.sales.kind === "error" || input.commissions.kind === "error") {
    return { kind: "unavailable", notice: "results_unavailable", kpis: emptyKpis(), series: [] };
  }
  if (
    input.sales.kind === "core_writer_pending" ||
    input.commissions.kind === "core_writer_pending"
  ) {
    return {
      kind: "core_pending",
      notice: "sales_commission_center_readers_pending",
      kpis: emptyKpis(),
      series: [],
    };
  }

  const series = Array.isArray(input.series)
    ? input.series.filter(
        (p) =>
          typeof p.month === "string" &&
          /^\d{4}-\d{2}$/.test(p.month) &&
          Number.isFinite(p.revenueMinor) &&
          Number.isFinite(p.commissionMinor) &&
          typeof p.currency === "string" &&
          /^[A-Z]{3}$/.test(p.currency),
      )
    : [];

  const kpis: DashboardResultsKpis = {
    confirmedSalesCount:
      typeof input.kpis?.confirmedSalesCount === "number"
        ? input.kpis.confirmedSalesCount
        : input.sales.rowCount,
    netRevenueMinor:
      typeof input.kpis?.netRevenueMinor === "number" ? input.kpis.netRevenueMinor : null,
    commissionEarnedMinor:
      typeof input.kpis?.commissionEarnedMinor === "number"
        ? input.kpis.commissionEarnedMinor
        : null,
    currency: typeof input.kpis?.currency === "string" ? input.kpis.currency : null,
  };

  if (input.sales.kind === "empty" && input.commissions.kind === "empty" && series.length === 0) {
    return {
      kind: "empty",
      notice: "results_empty_verified",
      kpis: {
        confirmedSalesCount: 0,
        netRevenueMinor: 0,
        commissionEarnedMinor: 0,
        currency: kpis.currency,
      },
      series: [],
    };
  }

  return {
    kind: "populated",
    notice: "results_from_core",
    kpis,
    series,
  };
}
