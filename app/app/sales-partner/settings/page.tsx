import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SalesPartnerSettingsHubPanel } from "@/components/app/sales-partner-commercial/SalesPartnerSettingsHubPanel";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";
import { getLocale } from "@/lib/i18n/get-locale";

export default async function SalesPartnerSettingsPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner/settings");
  }
  if (ctx.mode === "csp") {
    redirect("/app/settings/sales-partner/branding");
  }
  if (ctx.mode !== "tenant_commercial") {
    return null;
  }

  const locale = await getLocale();

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[200px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      }
    >
      <SalesPartnerSettingsHubPanel
        labels={ctx.labels}
        locale={locale}
        organizationName={null}
      />
    </Suspense>
  );
}
