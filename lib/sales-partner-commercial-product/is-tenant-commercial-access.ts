import type { CommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import {
  isMerchantAdminSalesPartnerPath,
  requestedCommercialSalesPartnerSurface,
} from "@/lib/sales-partner-commercial-product/sales-partner-surface";

type AllowedCommercialAccess = Extract<CommercialPanelAccess, { kind: "allowed" }>;
type TenantCommercialAccess = AllowedCommercialAccess & { source: "tenant_commercial" };

/** Narrow commercial-panel access to paid tenant_commercial (type-safe). */
export function isTenantCommercialAccess(
  access: CommercialPanelAccess,
): access is TenantCommercialAccess {
  return access.kind === "allowed" && access.source === "tenant_commercial";
}

/**
 * True when this request should use owner commercial surfaces (not CSP seller thin hosts).
 * Dual-identity sessions that still carry csp/growth stay on seller surfaces.
 */
export function shouldUseTenantCommercialOwnerSurface(
  access: CommercialPanelAccess,
): boolean {
  if (!isTenantCommercialAccess(access)) return false;
  const hasSellerIdentity =
    access.authorizedSources.includes("csp") ||
    access.authorizedSources.includes("growth");
  return !hasSellerIdentity;
}

/** Company seller without an Aipify seller identity. */
export function isMerchantSellerAccess(
  access: CommercialPanelAccess,
): access is AllowedCommercialAccess & { source: "tenant_seller" } {
  return access.kind === "allowed" && access.source === "tenant_seller";
}

/**
 * Keep paid merchant-admin Sales Partner when the actor is commercial-only,
 * a company seller, on a merchant-admin path, or has explicitly chosen that surface.
 * Dual-role seller identity on shared destinations stays on the seller journey.
 */
export function shouldPreserveMerchantSalesPartnerSurface(
  access: CommercialPanelAccess,
  input: {
    pathname?: string | null;
    search?: string | null;
    cookie?: string | null;
  } = {},
): boolean {
  if (isMerchantSellerAccess(access) || shouldUseTenantCommercialOwnerSurface(access)) {
    return true;
  }
  if (access.kind !== "allowed") return false;
  if (!access.authorizedSources.includes("tenant_commercial")) return false;
  return (
    isMerchantAdminSalesPartnerPath(input.pathname) ||
    requestedCommercialSalesPartnerSurface(input)
  );
}

/** Canonical company-seller landing. Never send this actor to Aipify seller hosts. */
export const MERCHANT_SELLER_HOME_PATH = "/app/sales-partner/products" as const;
