import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SalesPartnerSellersAdminPanel } from "@/components/app/sales-partner-commercial";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";

export default async function SalesPartnerSellersAdminPage() {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner/sellers");
  }
  if (ctx.mode === "tenant_seller") {
    redirect("/app/sales-partner/products");
  }
  if (ctx.mode === "csp") {
    const PartnersProspects = (await import("@/app/partners/customers/prospects/page")).default;
    return <PartnersProspects />;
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
      <SalesPartnerSellersAdminPanel
        labels={ctx.labels}
        licenseActive={ctx.licenseActive}
        licenseLevelKey={ctx.licenseLevelKey}
        maxActiveSellers={ctx.maxActiveSellers}
        activeSellerCount={ctx.activeSellerCount}
        pendingInvitationCount={ctx.pendingInvitationCount}
        programId={ctx.programId}
      />
    </Suspense>
  );
}
