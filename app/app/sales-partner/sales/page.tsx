import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SalesPartnerSalesCommissionHubPanel } from "@/components/app/sales-partner-commercial/SalesPartnerSalesCommissionHubPanel";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";

export default async function SalesPartnerSalesPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner/sales");
  }
  if (ctx.mode === "csp") {
    redirect("/partners/settlement");
  }
  if (ctx.mode !== "tenant_commercial") {
    return null;
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[200px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      }
    >
      <SalesPartnerSalesCommissionHubPanel
        labels={ctx.labels}
        licenseActive={ctx.licenseActive}
        locale={ctx.locale}
      />
    </Suspense>
  );
}
