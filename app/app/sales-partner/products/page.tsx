import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { SALES_PARTNER_OWNER_ROUTE_ALIASES } from "@/lib/sales-partner-commercial-product/owner-module-tabs";

/**
 * Product catalog is not the primary paid Sales Partner owner surface.
 * Commercial owners land on Settings; CSP partners keep materials/products plane.
 */
export default async function SalesPartnerProductsAdminPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/products");
  }
  if (access.source === "tenant_commercial") {
    redirect(
      SALES_PARTNER_OWNER_ROUTE_ALIASES["/app/sales-partner/products"] ??
        "/app/sales-partner/settings",
    );
  }

  const { SalesPartnerProductAdminPanel } = await import(
    "@/components/app/sales-partner-commercial"
  );
  const { buildSalesPartnerCommercialLabels } = await import(
    "@/lib/sales-partner-commercial-product/labels"
  );
  const { getCustomerAppDictionaryForSplits } = await import("@/lib/i18n/get-dictionary");
  const { getLocale } = await import("@/lib/i18n/get-locale");
  const { createTranslator } = await import("@/lib/i18n/translate");
  const { Suspense } = await import("react");
  const { AipifyLoader } = await import("@/components/ui/aipify-loader");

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
