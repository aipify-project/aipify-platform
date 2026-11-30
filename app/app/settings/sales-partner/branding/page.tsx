import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { SalesPartnerBrandingSettingsPanel } from "@/components/app/sales-partner-commercial";
import { buildSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

/**
 * Commercial owners → Settings → Recruitment (fixed landing).
 * CSP / Growth Partners keep the legacy branding host (colors remain for free program).
 */
export default async function SalesPartnerBrandingSettingsPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/settings/sales-partner/branding");
  }
  if (access.source === "tenant_commercial") {
    redirect("/app/sales-partner/settings?tab=recruitment");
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
      <SalesPartnerBrandingSettingsPanel labels={labels} />
    </Suspense>
  );
}
