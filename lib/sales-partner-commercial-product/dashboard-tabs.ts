/**
 * Sales Partner Overview — URL-driven interior tabs (?tab=).
 * Sidebar routes (Sellers, Sales, Marketing, Messages, Settings) stay separate.
 */

export const SALES_PARTNER_DASHBOARD_TAB_IDS = [
  "overview",
  "setup",
  "recruitment",
  "activity",
  "results",
] as const;

export type SalesPartnerDashboardTabId = (typeof SALES_PARTNER_DASHBOARD_TAB_IDS)[number];

export const DEFAULT_SALES_PARTNER_DASHBOARD_TAB: SalesPartnerDashboardTabId = "overview";

export const SALES_PARTNER_DASHBOARD_ROUTE = "/app/sales-partner";

const ALIASES: Record<string, SalesPartnerDashboardTabId> = {
  overview: "overview",
  oversigt: "overview",
  setup: "setup",
  oppsett: "setup",
  onboarding: "setup",
  recruitment: "recruitment",
  rekruttering: "recruitment",
  activity: "activity",
  aktivitet: "activity",
  results: "results",
  resultater: "results",
};

export function isSalesPartnerDashboardTabId(
  value: unknown,
): value is SalesPartnerDashboardTabId {
  return (
    typeof value === "string" &&
    (SALES_PARTNER_DASHBOARD_TAB_IDS as readonly string[]).includes(value)
  );
}

export function parseSalesPartnerDashboardTab(
  raw: string | null | undefined,
): SalesPartnerDashboardTabId {
  if (!raw) return DEFAULT_SALES_PARTNER_DASHBOARD_TAB;
  const key = raw.trim().toLowerCase();
  if (isSalesPartnerDashboardTabId(key)) return key;
  return ALIASES[key] ?? DEFAULT_SALES_PARTNER_DASHBOARD_TAB;
}

export function salesPartnerDashboardTabHref(tab: SalesPartnerDashboardTabId): string {
  if (tab === DEFAULT_SALES_PARTNER_DASHBOARD_TAB) return SALES_PARTNER_DASHBOARD_ROUTE;
  return `${SALES_PARTNER_DASHBOARD_ROUTE}?tab=${tab}`;
}

/** Required setup steps — Upgrade is optional and excluded from progress denominator. */
export const REQUIRED_SETUP_STEP_COUNT = 5;

/** Near-capacity warning threshold (percent). */
export const CAPACITY_NEAR_PERCENT = 80;
