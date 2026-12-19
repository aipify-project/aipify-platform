import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SalesPartnerMarketingHubPanel } from "@/components/app/sales-partner-commercial/SalesPartnerMarketingHubPanel";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";

export default async function SalesPartnerMarketingPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner/marketing");
  }
  if (ctx.mode === "tenant_seller") {
    redirect("/app/sales-partner/materials");
  }
  if (ctx.mode === "csp") {
    redirect("/app/sales-partner/materials");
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
      <SalesPartnerMarketingHubPanel labels={ctx.labels} licenseActive={ctx.licenseActive} />
    </Suspense>
  );
}
