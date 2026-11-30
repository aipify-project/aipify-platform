import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { isTenantCommercialAccess } from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { SALES_PARTNER_OWNER_ROUTE_ALIASES } from "@/lib/sales-partner-commercial-product/owner-module-tabs";
import { SalesPartnerProductAdminPanel } from "@/components/app/sales-partner-commercial";
import { buildSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

/**
 * Product catalog is not the primary paid Sales Partner owner surface.
 * Commercial owners land on Settings; CSP partners keep the product catalog plane.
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

  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  const labels = buildSalesPartnerCommercialLabels(createTranslator(dict));

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[320px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      }
    >
      <SalesPartnerProductAdminPanel labels={labels} />
    </Suspense>
  );
}
