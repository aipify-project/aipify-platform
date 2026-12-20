/**
 * Canonical APP seller destinations.
 * Legacy Growth Partner Operations Center and /partners URLs stay compatible
 * through authorized seller-panel, Academy, payout, and commission destinations.
 */

import { mapPartnersHrefToAppHost } from "@/lib/sales-partner-app-migration/phase-c-shared-surfaces";

export const SELLER_PANEL_ROUTE = "/app/sales-partner";
export const SELLER_ACADEMY_ROUTE = "/app/sales-partner/academy";
export const SELLER_PAYOUT_ROUTE = "/app/profile?tab=payout";
export const SELLER_HELP_ROUTE = "/app/sales-partner/help";
export const SELLER_COMMISSIONS_ROUTE = "/app/sales-partner/commissions";

const GROWTH_PARTNER_PREFIX = "/app/growth-partner";
const GROWTH_PARTNER_OPERATIONS_PREFIX = "/app/growth-partner-operations";

const GROWTH_PARTNER_PATH_MAP: Record<string, string> = {
  "/app/growth-partner": SELLER_PANEL_ROUTE,
  "/app/growth-partner/": SELLER_PANEL_ROUTE,
  "/app/growth-partner-operations": SELLER_PANEL_ROUTE,
  "/app/growth-partner-operations/": SELLER_PANEL_ROUTE,
  "/app/growth-partner/academy": SELLER_ACADEMY_ROUTE,
  "/app/growth-partner/training": SELLER_ACADEMY_ROUTE,
  "/app/growth-partner/certifications": "/app/sales-partner/certificates",
  "/app/growth-partner/payouts": SELLER_PAYOUT_ROUTE,
  "/app/growth-partner/commissions": SELLER_COMMISSIONS_ROUTE,
  "/app/growth-partner/customers": "/app/sales-partner/customers",
  "/app/growth-partner/leads": "/app/sales-partner/leads",
  "/app/growth-partner/marketing": "/app/sales-partner/marketing",
  "/app/growth-partner/campaigns": "/app/sales-partner/marketing",
  "/app/growth-partner/resources": "/app/sales-partner/materials",
  "/app/growth-partner/resource-center": "/app/sales-partner/materials",
  "/app/growth-partner/support": SELLER_HELP_ROUTE,
  "/app/growth-partner/performance": SELLER_PANEL_ROUTE,
  "/app/growth-partner/opportunities": "/app/sales-partner/pipeline",
  "/app/growth-partner/business-planning": SELLER_PANEL_ROUTE,
  "/app/growth-partner/core-values": SELLER_PANEL_ROUTE,
};

function splitPath(raw: string): { path: string; search: string; hash: string } {
  const hashIndex = raw.indexOf("#");
  const hash = hashIndex >= 0 ? raw.slice(hashIndex) : "";
  const withoutHash = hashIndex >= 0 ? raw.slice(0, hashIndex) : raw;
  const queryIndex = withoutHash.indexOf("?");
  if (queryIndex < 0) return { path: withoutHash, search: "", hash };
  return {
    path: withoutHash.slice(0, queryIndex),
    search: withoutHash.slice(queryIndex),
    hash,
  };
}

function isLegacySellerPath(path: string): boolean {
  return (
    path === GROWTH_PARTNER_PREFIX ||
    path.startsWith(`${GROWTH_PARTNER_PREFIX}/`) ||
    path === GROWTH_PARTNER_OPERATIONS_PREFIX ||
    path.startsWith(`${GROWTH_PARTNER_OPERATIONS_PREFIX}/`) ||
    path === "/partners" ||
    path.startsWith("/partners/")
  );
}

function mapPartnersPath(path: string, search: string): string {
  const tab = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get("tab");
  if (
    path === "/partners/account/profile" ||
    path.startsWith("/partners/account/profile/")
  ) {
    if (tab === "payout" || tab === "utbetaling" || tab === "bank") return SELLER_PAYOUT_ROUTE;
    return "/app/profile";
  }
  if (path === "/partners/academy" || path.startsWith("/partners/academy/")) {
    return SELLER_ACADEMY_ROUTE;
  }
  const mapped = mapPartnersHrefToAppHost(`${path}${search}`);
  const mappedPath = splitPath(mapped).path;
  if (mappedPath.startsWith("/app/")) return mappedPath;
  if (path === "/partners" || path === "/partners/") return SELLER_PANEL_ROUTE;
  return SELLER_PANEL_ROUTE;
}

function withPreservedQuery(destination: string, search: string, hash: string): string {
  if (!search && !hash) return destination;
  const dest = splitPath(destination);
  const params = new URLSearchParams(dest.search.startsWith("?") ? dest.search.slice(1) : dest.search);
  const extra = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  extra.forEach((value, key) => {
    if (!params.has(key)) params.set(key, value);
  });
  const nextSearch = params.toString();
  return `${dest.path}${nextSearch ? `?${nextSearch}` : ""}${hash || dest.hash}`;
}

/** Map any seller continuation path onto the canonical APP seller panel. */
export function canonicalizeSellerJourneyPath(raw: string | null | undefined): string {
  const value = (raw ?? "").trim();
  if (!value.startsWith("/")) return SELLER_PANEL_ROUTE;

  const { path, search, hash } = splitPath(value);
  if (path === "/register/workspace" || path.startsWith("/register/workspace/")) {
    return SELLER_PANEL_ROUTE;
  }
  if (path === "/app/account/invoices" || path.startsWith("/app/account/invoices/")) {
    return SELLER_PAYOUT_ROUTE;
  }
  if (path === "/app/invoices" || path.startsWith("/app/invoices/")) {
    return SELLER_PAYOUT_ROUTE;
  }
  if (
    path === "/app/settings/billing/invoice-details" ||
    path.startsWith("/app/settings/billing/invoice-details/")
  ) {
    return SELLER_PAYOUT_ROUTE;
  }

  if (GROWTH_PARTNER_PATH_MAP[path]) {
    return withPreservedQuery(GROWTH_PARTNER_PATH_MAP[path], search, hash);
  }
  if (path.startsWith(`${GROWTH_PARTNER_PREFIX}/`) || path.startsWith(`${GROWTH_PARTNER_OPERATIONS_PREFIX}/`)) {
    return withPreservedQuery(SELLER_PANEL_ROUTE, search, hash);
  }
  if (path === "/partners" || path.startsWith("/partners/")) {
    return withPreservedQuery(mapPartnersPath(path, search), search, hash);
  }
  if (path === "/app/sales-partner" || path.startsWith("/app/sales-partner/")) {
    return `${path}${search}${hash}`;
  }
  if (path === "/app/profile" || path.startsWith("/app/profile/")) {
    return `${path}${search}${hash}`;
  }
  if (isLegacySellerPath(path)) return SELLER_PANEL_ROUTE;
  return SELLER_PANEL_ROUTE;
}

export function mapGrowthPartnerPathToSellerPanel(
  pathname: string | null | undefined,
  search?: string | null,
): string {
  const path = (pathname ?? GROWTH_PARTNER_PREFIX).trim() || GROWTH_PARTNER_PREFIX;
  const query = search?.trim() ? (search.startsWith("?") ? search : `?${search}`) : "";
  return canonicalizeSellerJourneyPath(`${path}${query}`);
}

export function withSellerJourneyLocale(path: string, locale?: string | null): string {
  const lang = locale?.trim().toLowerCase();
  if (!lang) return path;
  const { path: onlyPath, search, hash } = splitPath(path);
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  if (!params.get("lang")) params.set("lang", lang);
  const nextSearch = params.toString();
  return `${onlyPath}${nextSearch ? `?${nextSearch}` : ""}${hash}`;
}
