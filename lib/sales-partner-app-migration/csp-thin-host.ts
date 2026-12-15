/**
 * CSP thin-host helpers — keep Aipify sellers on `/app/sales-partner/*`
 * without bouncing to the legacy `/partners` URL space.
 */

import type { CommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { isTenantCommercialAccess } from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";

export function isCspOrGrowthSellerAccess(
  access: Extract<CommercialPanelAccess, { kind: "allowed" }>,
): boolean {
  return access.source === "csp" || access.source === "growth";
}

export function shouldHostCspPartnersSurface(
  access: Extract<CommercialPanelAccess, { kind: "allowed" }>,
): boolean {
  return !isTenantCommercialAccess(access) && isCspOrGrowthSellerAccess(access);
}
