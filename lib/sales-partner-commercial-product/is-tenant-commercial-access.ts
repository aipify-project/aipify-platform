import type { CommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";

/** Narrow commercial-panel access to paid tenant_commercial (type-safe). */
export function isTenantCommercialAccess(
  access: CommercialPanelAccess,
): access is Extract<CommercialPanelAccess, { kind: "allowed"; source: "tenant_commercial" }> {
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
