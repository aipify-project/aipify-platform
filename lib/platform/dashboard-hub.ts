/**
 * Platform Control Center hub — six summary tabs on /platform.
 * Detail administration stays in the sidebar; tabs are summaries with deep links.
 */

export type DashboardHubTabId =
  | "overview"
  | "sales"
  | "customers"
  | "products"
  | "support"
  | "operations";

export type DashboardPeriodId = "7d" | "30d" | "12m";

export type DashboardHubTab = {
  id: DashboardHubTabId;
  labelKey: string;
  icon: "layout-dashboard" | "trending-up" | "building-2" | "package" | "headset" | "activity";
};

export const DASHBOARD_HUB_TABS: readonly DashboardHubTab[] = [
  { id: "overview", labelKey: "platform.dashboardHub.tabs.overview", icon: "layout-dashboard" },
  { id: "sales", labelKey: "platform.dashboardHub.tabs.sales", icon: "trending-up" },
  { id: "customers", labelKey: "platform.dashboardHub.tabs.customers", icon: "building-2" },
  { id: "products", labelKey: "platform.dashboardHub.tabs.products", icon: "package" },
  { id: "support", labelKey: "platform.dashboardHub.tabs.support", icon: "headset" },
  { id: "operations", labelKey: "platform.dashboardHub.tabs.operations", icon: "activity" },
] as const;

export const DASHBOARD_PERIODS: readonly DashboardPeriodId[] = ["7d", "30d", "12m"] as const;

/** Instant snapshot metrics are not rewritten by period; only period-series charts are. */
export const DASHBOARD_PERIOD_AFFECTS = [
  "sales_series",
  "customer_growth_series",
  "product_revenue_series",
] as const;

/**
 * Period charts consume `/api/platform/billing/finance-metrics?view=series`
 * (finance_metrics_v1_20261205). Availability is runtime — never invent buckets.
 * Snapshot KPIs still come from get_platform_portal_dashboard (today / rolling 24h).
 */
export const DASHBOARD_PERIOD_SERIES_AVAILABLE = true;

/** Map Control Center period to Finance series query params. */
export function dashboardPeriodToFinanceSeriesParams(period: DashboardPeriodId): {
  grain: "day" | "month";
  from: string;
  to: string;
} {
  const to = new Date();
  const toIso = to.toISOString().slice(0, 10);
  const from = new Date(to);
  if (period === "7d") {
    from.setUTCDate(from.getUTCDate() - 6);
    return { grain: "day", from: from.toISOString().slice(0, 10), to: toIso };
  }
  if (period === "30d") {
    from.setUTCDate(from.getUTCDate() - 29);
    return { grain: "day", from: from.toISOString().slice(0, 10), to: toIso };
  }
  from.setUTCMonth(from.getUTCMonth() - 11);
  from.setUTCDate(1);
  return { grain: "month", from: from.toISOString().slice(0, 10), to: toIso };
}

export function parseDashboardHubTab(raw: string | null): DashboardHubTabId {
  if (raw && (DASHBOARD_HUB_TABS as readonly { id: string }[]).some((tab) => tab.id === raw)) {
    return raw as DashboardHubTabId;
  }
  return "overview";
}

export function parseDashboardPeriod(raw: string | null): DashboardPeriodId {
  if (raw === "7d" || raw === "30d" || raw === "12m") return raw;
  return "30d";
}

export function dashboardHubHref(tab: DashboardHubTabId, period: DashboardPeriodId = "30d"): string {
  const params = new URLSearchParams();
  if (tab !== "overview") params.set("tab", tab);
  if (period !== "30d") params.set("period", period);
  const query = params.toString();
  return query ? `/platform?${query}` : "/platform";
}
