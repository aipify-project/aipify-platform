/**
 * Paid Sales Partner owner module — six compact horizontal tabs.
 * Subfunctions live under these tabs; deep links redirect via aliases.
 */

export const SALES_PARTNER_OWNER_MODULE_BASE = "/app/sales-partner" as const;

export type SalesPartnerOwnerTabId =
  | "overview"
  | "sellers"
  | "sales"
  | "marketing"
  | "communication"
  | "settings";

export type SalesPartnerOwnerTab = {
  id: SalesPartnerOwnerTabId;
  href: string;
  labelKey: string;
};

export const SALES_PARTNER_OWNER_TABS: readonly SalesPartnerOwnerTab[] = [
  {
    id: "overview",
    href: SALES_PARTNER_OWNER_MODULE_BASE,
    labelKey: "customerApp.portalStructure.nav.salesPartnerOverview",
  },
  {
    id: "sellers",
    href: `${SALES_PARTNER_OWNER_MODULE_BASE}/sellers`,
    labelKey: "customerApp.portalStructure.nav.salesPartnerSellers",
  },
  {
    id: "sales",
    href: `${SALES_PARTNER_OWNER_MODULE_BASE}/sales`,
    labelKey: "customerApp.portalStructure.nav.salesPartnerCommissions",
  },
  {
    id: "marketing",
    href: `${SALES_PARTNER_OWNER_MODULE_BASE}/marketing`,
    labelKey: "customerApp.portalStructure.nav.salesPartnerMarketing",
  },
  {
    id: "communication",
    href: `${SALES_PARTNER_OWNER_MODULE_BASE}/messages`,
    labelKey: "customerApp.portalStructure.nav.salesPartnerMessages",
  },
  {
    id: "settings",
    href: `${SALES_PARTNER_OWNER_MODULE_BASE}/settings`,
    labelKey: "customerApp.portalStructure.nav.salesPartnerSettings",
  },
] as const;

/** Legacy deep links → canonical tab routes (preserve bookmarks). */
export const SALES_PARTNER_OWNER_ROUTE_ALIASES: Readonly<Record<string, string>> = {
  "/app/sales-partner/products": `${SALES_PARTNER_OWNER_MODULE_BASE}/sales?tab=products`,
  "/app/sales-partner/customers": `${SALES_PARTNER_OWNER_MODULE_BASE}/sellers?tab=applications`,
  "/app/sales-partner/links": `${SALES_PARTNER_OWNER_MODULE_BASE}/marketing?tab=links`,
  "/app/sales-partner/materials": `${SALES_PARTNER_OWNER_MODULE_BASE}/marketing?tab=materials`,
  "/app/sales-partner/academy": `${SALES_PARTNER_OWNER_MODULE_BASE}/marketing?tab=learning`,
  "/app/sales-partner/commissions": `${SALES_PARTNER_OWNER_MODULE_BASE}/sales?tab=commissions`,
  "/app/settings/sales-partner/branding": `${SALES_PARTNER_OWNER_MODULE_BASE}/settings?tab=recruitment`,
  "/app/sales-partner/email-templates": `${SALES_PARTNER_OWNER_MODULE_BASE}/settings?tab=communication`,
  "/app/settings/sales-partner/email-templates": `${SALES_PARTNER_OWNER_MODULE_BASE}/settings?tab=communication`,
  "/app/settings/sales-partner/onboarding": `${SALES_PARTNER_OWNER_MODULE_BASE}/settings?tab=recruitment`,
  /** Legacy Settings tabs consolidated — capacity via license snapshot; settlement under Sales. */
  "/app/sales-partner/settings?tab=program": `${SALES_PARTNER_OWNER_MODULE_BASE}/settings?tab=recruitment`,
  "/app/sales-partner/settings?tab=settlement": `${SALES_PARTNER_OWNER_MODULE_BASE}/sales?tab=settlements`,
  /** Legacy general commission rules editor → canonical company terms administration. */
  "/app/sales-partner/sales?tab=rules": `${SALES_PARTNER_OWNER_MODULE_BASE}/settings?tab=commission`,
};

export function resolveSalesPartnerOwnerTab(pathname: string): SalesPartnerOwnerTabId {
  const path = pathname.split("?")[0]?.replace(/\/$/, "") || "";
  if (path.endsWith("/sellers")) return "sellers";
  if (path.endsWith("/sales") || path.endsWith("/commissions")) return "sales";
  if (path.endsWith("/marketing") || path.endsWith("/links") || path.endsWith("/materials") || path.endsWith("/academy")) {
    return "marketing";
  }
  if (path.endsWith("/messages")) return "communication";
  if (path.endsWith("/settings") || path.includes("/settings/sales-partner")) return "settings";
  return "overview";
}
