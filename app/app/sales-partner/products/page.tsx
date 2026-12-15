import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { isTenantCommercialAccess } from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { SALES_PARTNER_OWNER_ROUTE_ALIASES } from "@/lib/sales-partner-commercial-product/owner-module-tabs";

/**
 * Product catalog for Aipify CSP sellers (no paid SP subscription).
 * Paid tenant commercial owners land on Settings — product admin is not their primary surface.
 */
export default async function SalesPartnerProductsAdminPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/products");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    return null;
  }
  if (isTenantCommercialAccess(access)) {
    redirect(
      SALES_PARTNER_OWNER_ROUTE_ALIASES["/app/sales-partner/products"] ??
        "/app/sales-partner/settings",
    );
  }

  const PartnersProductCatalog = (
    await import("@/app/partners/marketing/product-catalog/page")
  ).default;

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[320px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      }
    >
      <PartnersProductCatalog />
    </Suspense>
  );
}
