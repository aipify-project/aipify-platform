import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import {
  SalesPartnerCommercialDashboard,
  SalesPartnerGrowWithAipifyPanel,
} from "@/components/app/sales-partner-commercial";
import { loadCommercialSalesPartnerPage } from "@/lib/sales-partner-commercial-product/load-commercial-page";
import { parseSalesPartnerDashboardTab } from "@/lib/sales-partner-commercial-product/dashboard-tabs";
import { buildGrowWithAipifyModel } from "@/lib/sales-partner-commercial-product/grow-with-aipify";
import { buildSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { loadSubscriptionProductReads } from "@/lib/commercial-packages/load-kompis-product-access";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SalesPartnerOverviewPage({ searchParams }: PageProps) {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    redirect("/login?next=/app/sales-partner");
  }
  if (ctx.mode === "tenant_seller") {
    redirect("/app/sales-partner/products");
  }
  if (ctx.mode === "csp") {
    const PartnersHome = (await import("@/app/partners/page")).default;
    const locale = await getLocale();
    const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
    const labels = buildSalesPartnerCommercialLabels(createTranslator(dict));
    const growModel = buildGrowWithAipifyModel({ audience: "seller", access: null });
    return (
      <div className="space-y-6">
        <PartnersHome />
        <SalesPartnerGrowWithAipifyPanel labels={labels} model={growModel} />
      </div>
    );
  }
  if (ctx.mode !== "tenant_commercial") {
    return null;
  }

  const params = (await searchParams) ?? {};
  const rawTab = typeof params.tab === "string" ? params.tab : null;
  const initialTab = parseSalesPartnerDashboardTab(rawTab);

  const { access } = await loadSubscriptionProductReads();
  const growModel = buildGrowWithAipifyModel({
    audience: "owner_admin",
    access,
    capacityUsed: ctx.activeSellerCount,
    capacityMax: ctx.maxActiveSellers,
    // Booking/Design Pack stay coming-soon until separately activated — never fake buy CTAs.
    bookingConnectAvailable: false,
    designPackAvailable: false,
  });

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
        growModel={growModel}
      />
    </Suspense>
  );
}
