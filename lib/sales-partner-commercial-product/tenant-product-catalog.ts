/**
 * Tenant-owned Sales Partner product catalog (business offerings for sellers).
 *
 * Distinct from:
 * - Aipify Product Center (`get_app_commerce_published_catalog` / sales_partner_* SKUs)
 * - CSP sales products (`csp_sales_products`)
 *
 * Until Core tenant product tables/RPCs are applied (see sql-candidate),
 * reads return an honest empty catalog — never Aipify subscription cards.
 */

import { SALES_PARTNER_COMMERCIAL_PRODUCT_KEY } from "./constants";

/** Aipify-owned commercial SKUs that must never appear as tenant seller offerings. */
export const AIPIFY_COMMERCIAL_PRODUCT_KEYS = new Set<string>([
  SALES_PARTNER_COMMERCIAL_PRODUCT_KEY,
  "sales_partner_starter",
  "sales_partner_growth",
  "sales_partner_business",
  "sales_partner_enterprise",
  "sales_partner_professional",
]);

export function isAipifyCommercialSubscriptionProductKey(productKey: string): boolean {
  const key = productKey.trim().toLowerCase();
  if (!key) return false;
  if (AIPIFY_COMMERCIAL_PRODUCT_KEYS.has(key)) return true;
  // Never treat Aipify license SKUs as tenant offerings.
  if (key.startsWith("sales_partner_") && !key.startsWith("tenant_")) return true;
  return false;
}

export type TenantProductCatalogRow = {
  productKey: string;
  title: string;
  subtitle: string | null;
  status: "draft" | "active" | "unlisted" | "unavailable";
  offeredToSellers: boolean;
  priceAvailable: boolean;
  priceLabel: string | null;
};

/**
 * Load tenant program product rows. Fail-closed empty until Core contract exists.
 * Never falls back to App Commerce / CSP catalogs.
 */
export async function loadTenantCommercialProductCatalog(_input: {
  organizationId: string;
  programId: string | null;
}): Promise<{
  rows: TenantProductCatalogRow[];
  source: "tenant_core" | "empty_unconfigured";
  notice: string;
}> {
  // Core tenant product tables are not yet LIVE for tenant_commercial.
  // Returning empty is correct — never substitute Aipify Product Center.
  void _input;
  return {
    rows: [],
    source: "empty_unconfigured",
    notice: "tenant_catalog_unconfigured",
  };
}
