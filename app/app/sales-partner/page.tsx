import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SalesPartnerCommercialDashboard } from "@/components/app/sales-partner-commercial";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";
import { parseSalesPartnerDashboardTab } from "@/lib/sales-partner-commercial-product/dashboard-tabs";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SalesPartnerOverviewPage({ searchParams }: PageProps) {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner");
  }
  if (ctx.mode === "csp") {
    const PartnersHome = (await import("@/app/partners/page")).default;
    return <PartnersHome />;
  }
  if (ctx.mode !== "tenant_commercial") {
    return null;
  }

  const params = (await searchParams) ?? {};
  const rawTab = typeof params.tab === "string" ? params.tab : null;
  const initialTab = parseSalesPartnerDashboardTab(rawTab);

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[200px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      }
    >
      <SalesPartnerCommercialDashboard
        labels={ctx.labels}
        licenseActive={ctx.licenseActive}
        licenseLevelKey={ctx.licenseLevelKey}
        maxActiveSellers={ctx.maxActiveSellers}
        activeSellerCount={ctx.activeSellerCount}
        pendingInvitationCount={ctx.pendingInvitationCount}
        organizationId={ctx.organizationId}
        initialTab={initialTab}
      />
    </Suspense>
  );
}
