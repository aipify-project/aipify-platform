import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SalesPartnerSalesCommissionHubPanel } from "@/components/app/sales-partner-commercial/SalesPartnerSalesCommissionHubPanel";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";

/**
 * Sales / commission hub for tenant commercial.
 * CSP sellers stay on commissions thin-host (settlement) — no /partners bounce.
 */
export default async function SalesPartnerSalesPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner/sales");
  }
  if (ctx.mode === "tenant_seller") {
    redirect("/app/sales-partner/commissions");
  }
  if (ctx.mode === "csp") {
    redirect("/app/sales-partner/commissions");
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
