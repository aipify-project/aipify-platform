import { Suspense } from "react";
import { redirect } from "next/navigation";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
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
import { SellerApplicationStatusPanel } from "@/components/app/sales-partner-commercial/SellerApplicationStatusPanel";
import { ApprovedSellerOverviewPanel } from "@/components/app/sales-partner-commercial/ApprovedSellerOverviewPanel";
import { tryLoadPublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { resolveAcademyLearnerAccess } from "@/lib/certified-sales-partner/academy/learner-access";
import { buildSellerApplicationLabels } from "@/lib/sales-partner-commercial-product/seller-application-labels";
import { buildApprovedSellerOverviewLabels } from "@/lib/sales-partner-commercial-product/approved-seller-overview-labels";
import { sellerApplicationPanelView } from "@/lib/sales-partner-commercial-product/seller-application-panel-model";
import { loadApprovedSellerOverview } from "@/lib/sales-partner-commercial-product/load-approved-seller-overview";
import { readSellerAuthorizedCompaniesForPanel } from "@/lib/sales-partner-commercial-product/seller-authorized-companies-load";
import { resolvePersonalSellerJourney } from "@/lib/app/personal-seller-journey";
import {
  sellerApplicationDisplayStatusLabel,
  sellerApplicationVisibleStatusKey,
} from "@/lib/sales-partner-commercial-product/pending-seller-route-access";
import type { PublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

async function renderSellerOverview(profile: PublicSellerCanonicalProfile, authUserId: string) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure", "growthPartners"]);
  const t = createTranslator(dict);
  const journey = resolvePersonalSellerJourney(profile);
  const statusKey = sellerApplicationVisibleStatusKey(profile.partnerStatus);
  const statusLabel = sellerApplicationDisplayStatusLabel(statusKey, t);

  if (journey.stage === "approved_training" || journey.stage === "certified") {
    const overview = await loadApprovedSellerOverview({ authUserId, profile });
    const supabase = await createClient();
    const companiesRead = await readSellerAuthorizedCompaniesForPanel({ supabase });
    if (!companiesRead.ok) {
      const { renderSellerPageUnavailable } = await import(
        "@/lib/app/approved-seller-native-host"
      );
      return renderSellerPageUnavailable();
    }
    const companies = companiesRead.companies;
    const labels = buildSalesPartnerCommercialLabels(t);
    const growModel = buildGrowWithAipifyModel({
      audience: "seller",
      access: null,
      salesRightsOpen: journey.salesRightsOpen,
    });
    return (
      <div className="space-y-6">
        <Suspense
          fallback={
            <div className="flex min-h-[200px] items-center justify-center">
              <AipifyLoader centered />
            </div>
          }
        >
          <ApprovedSellerOverviewPanel
            labels={buildApprovedSellerOverviewLabels(t)}
            statusLabel={statusLabel}
            fullName={profile.fullName}
            locale={locale}
            trainingProgressPct={profile.trainingProgressPct}
            salesRightsOpen={journey.salesRightsOpen}
            kpis={overview.kpis}
            companies={companies}
          />
        </Suspense>
        <SalesPartnerGrowWithAipifyPanel labels={labels} model={growModel} />
      </div>
    );
  }

  return (
    <SellerApplicationStatusPanel
      labels={buildSellerApplicationLabels(t)}
      statusLabel={statusLabel}
      locale={locale}
      {...sellerApplicationPanelView(profile)}
    />
  );
}

export default async function SalesPartnerOverviewPage({ searchParams }: PageProps) {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized" || ctx.mode === "temporarily_unavailable") {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      redirect("/login?next=/app/sales-partner");
    }
    const profile = (await tryLoadPublicSellerCanonicalProfile(user.id)).profile;
    if (profile) {
      return renderSellerOverview(profile, user.id);
    }
    if (ctx.mode === "temporarily_unavailable") {
      const { renderSellerPageUnavailable } = await import(
        "@/lib/app/approved-seller-native-host"
      );
      return renderSellerPageUnavailable();
    }
    const learner = await resolveAcademyLearnerAccess({ supabase, authUserId: user.id });
    if (learner.allowed) {
      redirect("/app/sales-partner/academy");
    }
    redirect("/login?next=/app/sales-partner");
  }
  if (ctx.mode === "tenant_seller") {
    redirect("/app/sales-partner/products");
  }
  if (ctx.mode === "csp") {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    const profile = user ? (await tryLoadPublicSellerCanonicalProfile(user.id)).profile : null;
    const locale = await getLocale();
    const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure", "growthPartners"]);
    const t = createTranslator(dict);
    const labels = buildSalesPartnerCommercialLabels(t);
    if (profile && user) {
      return renderSellerOverview(profile, user.id);
    }
    const growModel = buildGrowWithAipifyModel({ audience: "seller", access: null });
    return <SalesPartnerGrowWithAipifyPanel labels={labels} model={growModel} />;
  }
  if (ctx.mode !== "tenant_commercial") {
    const { renderSellerPageUnavailable } = await import(
      "@/lib/app/approved-seller-native-host"
    );
    return renderSellerPageUnavailable();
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

  const t = createTranslator(
    await getCustomerAppDictionaryForSplits(await getLocale(), ["portalStructure"]),
  );
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-4">
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${ctx.labels.salesTitle}`}
        />
      </div>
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
    </div>
  );
}
