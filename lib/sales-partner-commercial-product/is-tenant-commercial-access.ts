import type { CommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";

/** Narrow commercial-panel access to paid tenant_commercial (type-safe). */
export function isTenantCommercialAccess(
  access: CommercialPanelAccess,
): access is Extract<CommercialPanelAccess, { kind: "allowed"; source: "tenant_commercial" }> {
  return access.kind === "allowed" && access.source === "tenant_commercial";
}
