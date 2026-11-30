/**
 * Agent 2 / Platform contract for administrative commercial license assignment.
 * PREPARED — no Production grant until owner YES with exact org/product/capacity.
 * Distinct from paid_subscription and from free Growth Partners / CSP enrollment.
 */

export const ADMIN_COMMERCIAL_LICENSE_SOURCES = ["admin_manual"] as const;

export type AdminCommercialLicenseSource = (typeof ADMIN_COMMERCIAL_LICENSE_SOURCES)[number];

export type AdminCommercialLicensePreviewRequest = {
  ownerTenantId: string;
};

export type AdminCommercialLicenseAssignRequest = {
  ownerTenantId: string;
  licenseLevelKey: string;
  reason: string;
  maxActiveSellers?: number | null;
  expiresAt?: string | null;
  idempotencyKey?: string | null;
};

export type AdminCommercialLicenseAssignResult =
  | {
      ok: true;
      idempotent: boolean;
      licenseId: string;
      source: AdminCommercialLicenseSource;
    }
  | {
      ok: false;
      error:
        | "forbidden"
        | "paid_subscription_exists"
        | "owner_tenant_required"
        | "invalid_license_level_key"
        | "reason_required"
        | "capacity_required"
        | "not_authorized_target"
        | "rpc_unavailable";
      message: string;
    };

export const ADMIN_COMMERCIAL_LICENSE_RPC =
  "admin_assign_sales_partner_commercial_license" as const;

export const ADMIN_COMMERCIAL_LICENSE_SQL_CANDIDATE =
  "docs/platform/sql-candidates/admin_assign_commercial_license_v21.sql" as const;

/**
 * Products eligible for admin preview — Core catalog remains authoritative.
 * Never treat this list as a grant authorization.
 * Full plane mapping: lib/app-commerce/admin-product-architecture-matrix.ts
 * Only sales_partner_commercial is covered by the existing admin SQL candidate.
 */
export const ADMIN_COMMERCIAL_PREVIEW_PRODUCT_KEYS = [
  "sales_partner_commercial",
  "website_kompis",
  "kompis_bedrift",
] as const;

export {
  ADMIN_PRODUCT_ARCHITECTURE_MATRIX,
  adminSchemaSupportsProduct,
} from "./admin-product-architecture-matrix";

export function adminGrantCreatesRevenue(): false {
  return false;
}

export function adminGrantCreatesStripeArtifacts(): false {
  return false;
}
