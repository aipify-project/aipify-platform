/**
 * Administrative license / entitlement architecture matrix.
 * Product identities come from Canonical Product Registry — this matrix only
 * documents Core plane readiness, never a parallel product catalog.
 */

import { CANONICAL_PRODUCT_REGISTRY } from "@/lib/product-catalog/registry";
import { resolveAdminGrantEligibility } from "./admin-grant-from-registry";

export type AdminProductEntitlementPlane =
  | "sales_partner_program_licenses"
  | "organization_domain_license_pool"
  | "tenant_modules_or_product_access"
  | "commercial_addon_entitlements"
  | "site_scoped_design_pack"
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

function planeFromEligibility(
  plane: ReturnType<typeof resolveAdminGrantEligibility>["plane"],
): AdminProductEntitlementPlane {
  switch (plane) {
    case "sales_partner_program_licenses":
      return "sales_partner_program_licenses";
    case "organization_domain_license_pool":
      return "organization_domain_license_pool";
    case "tenant_modules_or_product_access":
      return "tenant_modules_or_product_access";
    case "site_scoped_design_pack":
      return "site_scoped_design_pack";
    default:
      return "unspecified_requires_new_candidate";
  }
}

/**
 * Derived from Canonical Product Registry — adding a registry product
 * automatically extends this matrix without page-local edits.
 */
export const ADMIN_PRODUCT_ARCHITECTURE_MATRIX: readonly AdminProductArchitectureRow[] =
  CANONICAL_PRODUCT_REGISTRY.map((def) => {
    const eligibility = resolveAdminGrantEligibility({
      productKey: def.productKey,
      moduleKey: def.moduleKey,
      dependsOnProductKeys: [],
      category: def.category,
    });
    const title = def.copy.en?.title ?? def.productKey;
    return {
      productKey: def.productKey,
      displayFamily: title,
      entitlementPlane: planeFromEligibility(eligibility.plane),
      existingAdminRpc: eligibility.rpc,
      sqlCandidatePath:
        eligibility.status === "core_extension_required"
          ? "docs/platform/sql-candidates/admin_commercial_product_chk_expansion_v1.sql"
          : eligibility.status === "site_scoped"
            ? "docs/platform/sql-candidates/admin_provision_design_pack_site_entitlement_v1.sql"
            : null,
      schemaSupportsAdminGrantToday:
        eligibility.status === "grantable" || eligibility.status === "site_scoped",
      notes:
        eligibility.reasonCode ??
        (eligibility.status === "grantable"
          ? "Core admin grant plane ready."
          : `Eligibility: ${eligibility.status}`),
    };
  });

export function adminSchemaSupportsProduct(productKey: string): boolean {
  const row = ADMIN_PRODUCT_ARCHITECTURE_MATRIX.find((r) => r.productKey === productKey);
  return row?.schemaSupportsAdminGrantToday === true;
}

export function productsBlockedOnSalesPartnerAdminRpc(): readonly string[] {
  return ADMIN_PRODUCT_ARCHITECTURE_MATRIX.filter(
    (r) => r.productKey !== "sales_partner_commercial" && !r.schemaSupportsAdminGrantToday,
  ).map((r) => r.productKey);
}
