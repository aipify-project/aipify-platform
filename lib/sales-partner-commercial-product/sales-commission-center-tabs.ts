/**
 * Sales & Commission Center sub-tabs (merchant Sales Partner only).
 * Growth Partners / CSP use /partners — never mix into this hub.
 */

export const SALES_COMMISSION_CENTER_ROUTE = "/app/sales-partner/sales" as const;

/** Legacy sales?tab=rules → Settings → Commission Terms (single editor). */
export const SALES_COMMISSION_RULES_REDIRECT =
  "/app/sales-partner/settings?tab=commission" as const;

export const SALES_COMMISSION_CENTER_TABS = [
  "overview",
  "sales",
  "commissions",
  "products",
  "settlements",
  "reports",
] as const;

export type SalesCommissionCenterTab = (typeof SALES_COMMISSION_CENTER_TABS)[number];

export function parseSalesCommissionCenterTab(
  raw: string | null | undefined,
): SalesCommissionCenterTab {
  const v = (raw ?? "").trim().toLowerCase();
  // Legacy: general rules editor moved to Settings → Commission Terms.
  if (v === "rules") return "overview";
  if ((SALES_COMMISSION_CENTER_TABS as readonly string[]).includes(v)) {
    return v as SalesCommissionCenterTab;
  }
  return "overview";
}

export function salesCommissionCenterTabHref(tab: SalesCommissionCenterTab): string {
  if (tab === "overview") return SALES_COMMISSION_CENTER_ROUTE;
  return `${SALES_COMMISSION_CENTER_ROUTE}?tab=${tab}`;
}

/** KPI ids for overview — values come from Core only; never invent totals. */
export const SALES_COMMISSION_CENTER_KPI_IDS = [
  "revenue_ex_vat",
  "confirmed_sales",
  "earned_commissions",
  "pending_qualification",
  "ready_for_settlement",
  "paid_in_period",
] as const;

export type SalesCommissionCenterKpiId = (typeof SALES_COMMISSION_CENTER_KPI_IDS)[number];
