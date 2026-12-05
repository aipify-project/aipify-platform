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
 * Existing get_platform_portal_dashboard + live sales projection expose
 * today (Europe/Oslo) and rolling 24h — not 7d/30d/12m bucket series.
 * Period charts stay unavailable until Agent 1/5 provide verified series readers.
 */
export const DASHBOARD_PERIOD_SERIES_AVAILABLE = false;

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
