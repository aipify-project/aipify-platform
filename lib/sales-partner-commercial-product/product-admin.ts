/**
 * Tenant Sales Partner product administration — Shopify-inspired APP UX.
 * Catalog/prices/commission persist owned by Agent 1 Core contracts.
 * Writes stay fail-closed until Agent 1 activates tenant product writers.
 */

import {
  SALES_PARTNER_COMMERCIAL_LEVEL_KEYS,
  SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS,
  type SalesPartnerCommercialLevelKey,
} from "./constants";

export const SALES_PARTNER_PRODUCT_ADMIN_ROUTE = "/app/sales-partner/products" as const;

/** Compile-time gate — never flip without Agent 1 coordination + YES. */
export const SALES_PARTNER_TENANT_PRODUCT_WRITES_ACTIVATED: boolean = false;

export type SalesPartnerProductAdminStatus =
  | "draft"
  | "active"
  | "unlisted"
  | "unavailable";

export type SalesPartnerProductAdminRow = {
  productKey: string;
  title: string;
  subtitle: string;
  status: SalesPartnerProductAdminStatus;
  offeredToSellers: boolean;
  /** Capacity hint from commercial matrix — never live price truth. */
  capacityHint: number | null;
  licenseLevelKey: SalesPartnerCommercialLevelKey | null;
  priceAvailable: boolean;
  priceLabel: string | null;
};

export type SalesPartnerProductAdminModel = {
  route: typeof SALES_PARTNER_PRODUCT_ADMIN_ROUTE;
  writesActivated: false;
  catalogFound: boolean;
  rows: SalesPartnerProductAdminRow[];
  /**
   * Internal layout contract for Shopify-inspired UX.
   * Stripped from API responses — never surface these keys as labels.
   */
  layout?: {
    primaryColumn: "details_media_pricing";
    secondaryColumn: "status_channels_organization";
    stickySave: true;
  };
  /** Honest empty — no fictional product cards. */
  emptyReason: "catalog_not_published" | "license_inactive" | null;
};

export function isSalesPartnerTenantProductWritesActivated(): boolean {
  return Boolean(SALES_PARTNER_TENANT_PRODUCT_WRITES_ACTIVATED);
}

/**
 * Present Core catalog rows when provided. Missing catalog → empty, not zeros.
 * Never invent product cards or prices.
 */
export function buildSalesPartnerProductAdminModel(input?: {
  licenseActive?: boolean;
  catalogRows?: Array<{
    productKey: string;
    title: string;
    subtitle?: string | null;
    status?: SalesPartnerProductAdminStatus;
    offeredToSellers?: boolean;
    licenseLevelKey?: string | null;
    priceAvailable?: boolean;
    priceLabel?: string | null;
    maxActiveSellers?: number | null;
  }> | null;
}): SalesPartnerProductAdminModel {
  const licenseActive = input?.licenseActive === true;
  const catalog = Array.isArray(input?.catalogRows) ? input!.catalogRows! : null;

  if (!licenseActive) {
    return {
      route: SALES_PARTNER_PRODUCT_ADMIN_ROUTE,
      writesActivated: false,
      catalogFound: false,
      rows: [],
      layout: {
        primaryColumn: "details_media_pricing",
        secondaryColumn: "status_channels_organization",
        stickySave: true,
      },
      emptyReason: "license_inactive",
    };
  }

  if (!catalog || catalog.length === 0) {
    return {
      route: SALES_PARTNER_PRODUCT_ADMIN_ROUTE,
      writesActivated: false,
      catalogFound: false,
      rows: [],
      layout: {
        primaryColumn: "details_media_pricing",
        secondaryColumn: "status_channels_organization",
        stickySave: true,
      },
      emptyReason: "catalog_not_published",
    };
  }

  const rows: SalesPartnerProductAdminRow[] = catalog.map((row) => {
    const level =
      row.licenseLevelKey &&
      (SALES_PARTNER_COMMERCIAL_LEVEL_KEYS as readonly string[]).includes(row.licenseLevelKey)
        ? (row.licenseLevelKey as SalesPartnerCommercialLevelKey)
        : null;
    const requirement =
      level && level !== "custom" ? SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS[level] : null;
    return {
      productKey: row.productKey.trim(),
      title: row.title.trim() || row.productKey,
      subtitle: (row.subtitle ?? "").trim(),
      status: row.status ?? "unavailable",
      offeredToSellers: row.offeredToSellers === true,
      capacityHint:
        typeof row.maxActiveSellers === "number"
          ? row.maxActiveSellers
          : (requirement?.maxActiveSellers ?? null),
      licenseLevelKey: level,
      priceAvailable: row.priceAvailable === true,
      priceLabel: row.priceAvailable === true ? (row.priceLabel?.trim() || null) : null,
    };
  });

  return {
    route: SALES_PARTNER_PRODUCT_ADMIN_ROUTE,
    writesActivated: false,
    catalogFound: true,
    rows,
    layout: {
      primaryColumn: "details_media_pricing",
      secondaryColumn: "status_channels_organization",
      stickySave: true,
    },
    emptyReason: null,
  };
}
