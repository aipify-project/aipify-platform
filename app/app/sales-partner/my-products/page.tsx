import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { shouldUseTenantCommercialOwnerSurface } from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { SALES_PARTNER_OWNER_ROUTE_ALIASES } from "@/lib/sales-partner-commercial-product/owner-module-tabs";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";

/**
 * Legacy alias — canonical seller catalog is `/app/sales-partner/products`.
 */
export default async function SalesPartnerMyProductsPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect(`/login?next=${FOUNDATION_NAV_BINDINGS.salesPartnerProducts}`);
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    const { hasApprovedPersonalSellerHost, renderSellerPageUnavailable } = await import(
      "@/lib/app/approved-seller-native-host"
    );
    if (await hasApprovedPersonalSellerHost()) {
      redirect(FOUNDATION_NAV_BINDINGS.salesPartnerProducts);
    }
    return renderSellerPageUnavailable();
  }
  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect(
      SALES_PARTNER_OWNER_ROUTE_ALIASES["/app/sales-partner/products"] ??
        "/app/sales-partner/settings",
    );
  }
  redirect(FOUNDATION_NAV_BINDINGS.salesPartnerProducts);
}
