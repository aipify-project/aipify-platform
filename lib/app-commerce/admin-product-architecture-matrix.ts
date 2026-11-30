/**
 * Administrative license / entitlement architecture matrix (V24).
 * One commercial system — no parallel licensing engines.
 * Existing SQL candidate admin_assign_sales_partner_commercial_license covers Sales Partner only.
 */

export type AdminProductEntitlementPlane =
  | "sales_partner_program_licenses"
  | "organization_domain_license_pool"
  | "tenant_modules_or_product_access"
  | "commercial_addon_entitlements"
  | "unspecified_requires_new_candidate";

export type AdminProductArchitectureRow = {
  productKey: string;
  displayFamily: string;
  entitlementPlane: AdminProductEntitlementPlane;
  existingAdminRpc: string | null;
  sqlCandidatePath: string | null;
  schemaSupportsAdminGrantToday: boolean;
  notes: string;
};

/**
 * Complete Aipify product families for admin grant readiness.
 * Preview keys ≠ authorization to grant.
 */
export const ADMIN_PRODUCT_ARCHITECTURE_MATRIX: readonly AdminProductArchitectureRow[] = [
  {
    productKey: "sales_partner_commercial",
    displayFamily: "Sales Partner (paid commercial)",
    entitlementPlane: "sales_partner_program_licenses",
    existingAdminRpc: "admin_assign_sales_partner_commercial_license",
    sqlCandidatePath: "docs/platform/sql-candidates/admin_assign_commercial_license_v21.sql",
    schemaSupportsAdminGrantToday: true,
    notes:
      "Existing V21/V23/V24 SQL candidate. Distinct from free Growth Partners. Refuses overwrite of paid_subscription.",
  },
  {
    productKey: "kompis_web",
    displayFamily: "Kompis / Buddy Web",
    entitlementPlane: "tenant_modules_or_product_access",
    existingAdminRpc: null,
    sqlCandidatePath: null,
    schemaSupportsAdminGrantToday: false,
    notes:
      "Uses product/module access + domain capacity pool for sites. Do not route through Sales Partner admin RPC. Extra sites use kompis_web_extra_site quote after Stripe price YES.",
  },
  {
    productKey: "kompis_web_extra_site",
    displayFamily: "Kompis Web extra website",
    entitlementPlane: "organization_domain_license_pool",
    existingAdminRpc: null,
    sqlCandidatePath: null,
    schemaSupportsAdminGrantToday: false,
    notes:
      "Capacity expands only after verified payment (or separate pool-correction YES). Legacy purchase_domain_license had no payment_ref — refused without proof in APP guard.",
  },
  {
    productKey: "kompis_bedrift",
    displayFamily: "Kompis Business / Bedrift",
    entitlementPlane: "tenant_modules_or_product_access",
    existingAdminRpc: null,
    sqlCandidatePath: null,
    schemaSupportsAdminGrantToday: false,
    notes: "Admin grant requires a future product-scoped candidate — not Sales Partner seats.",
  },
  {
    productKey: "kompis_design",
    displayFamily: "Kompis Design",
    entitlementPlane: "unspecified_requires_new_candidate",
    existingAdminRpc: null,
    sqlCandidatePath: null,
    schemaSupportsAdminGrantToday: false,
    notes: "No admin assign RPC in existing candidate. Resolve Core product_key with Agent 2 before any YES.",
  },
  {
    productKey: "future_catalog_product",
    displayFamily: "Future Product Center products",
    entitlementPlane: "unspecified_requires_new_candidate",
    existingAdminRpc: null,
    sqlCandidatePath: null,
    schemaSupportsAdminGrantToday: false,
    notes: "Extend via additive SQL candidate per product plane — never a second licensing system.",
  },
] as const;

export function adminSchemaSupportsProduct(productKey: string): boolean {
  const row = ADMIN_PRODUCT_ARCHITECTURE_MATRIX.find((r) => r.productKey === productKey);
  return row?.schemaSupportsAdminGrantToday === true;
}

export function productsBlockedOnSalesPartnerAdminRpc(): readonly string[] {
  return ADMIN_PRODUCT_ARCHITECTURE_MATRIX.filter(
    (r) => r.productKey !== "sales_partner_commercial" && !r.schemaSupportsAdminGrantToday,
  ).map((r) => r.productKey);
}
