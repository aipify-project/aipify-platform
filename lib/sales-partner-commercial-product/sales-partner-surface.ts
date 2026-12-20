export const SALES_PARTNER_SURFACE_QUERY = "surface";
export const SALES_PARTNER_SURFACE_COOKIE = "aipify_sp_surface";

export type SalesPartnerSurfaceChoice = "seller" | "commercial";
export type SalesPartnerAccessPrefer = "auto" | "sales_partner_commercial";

const MERCHANT_ADMIN_PATHS = [
  "/app/sales-partner/sellers",
  "/app/sales-partner/sales",
  "/app/sales-partner/settings",
  "/app/sales-partner/recruitment",
] as const;

function pathOnly(pathname: string | null | undefined): string {
  const raw = (pathname ?? "").trim() || "/app/sales-partner";
  const withoutQuery = raw.split("?")[0] ?? raw;
  if (withoutQuery.length > 1 && withoutQuery.endsWith("/")) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery;
}

function searchParams(search: string | null | undefined): URLSearchParams {
  const raw = (search ?? "").trim();
  if (!raw) return new URLSearchParams();
  return new URLSearchParams(raw.startsWith("?") ? raw.slice(1) : raw);
}

export function parseSalesPartnerSurfaceChoice(
  value: string | null | undefined,
): SalesPartnerSurfaceChoice | null {
  const normalized = (value ?? "").trim().toLowerCase();
  if (normalized === "commercial" || normalized === "seller") return normalized;
  return null;
}

/** Merchant-admin destinations that stay on the paid Sales Partner module. */
export function isMerchantAdminSalesPartnerPath(pathname: string | null | undefined): boolean {
  const path = pathOnly(pathname);
  return MERCHANT_ADMIN_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

/**
 * Shared `/app/sales-partner` host:
 * merchant-admin paths keep the paid module;
 * explicit seller/commercial context wins on shared destinations;
 * otherwise seller identity wins and commercial-only owners still resolve commercially.
 */
export function resolveSalesPartnerAccessPrefer(input: {
  pathname?: string | null;
  search?: string | null;
  cookie?: string | null;
}): SalesPartnerAccessPrefer {
  if (isMerchantAdminSalesPartnerPath(input.pathname)) return "sales_partner_commercial";
  const query = parseSalesPartnerSurfaceChoice(searchParams(input.search).get(SALES_PARTNER_SURFACE_QUERY));
  if (query === "seller") return "auto";
  if (query === "commercial") return "sales_partner_commercial";
  if (parseSalesPartnerSurfaceChoice(input.cookie) === "commercial") {
    return "sales_partner_commercial";
  }
  return "auto";
}

export function requestedCommercialSalesPartnerSurface(input: {
  pathname?: string | null;
  search?: string | null;
  cookie?: string | null;
}): boolean {
  return resolveSalesPartnerAccessPrefer(input) === "sales_partner_commercial";
}
