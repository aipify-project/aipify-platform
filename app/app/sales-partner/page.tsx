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
import { SellerApplicationStatusPanel } from "@/components/app/sales-partner-commercial/SellerApplicationStatusPanel";
import {
  loadPublicSellerCanonicalProfile,
  publicSellerRegistryCancelled,
  publicSellerRegistryEligible,
} from "@/lib/platform/public-seller-canonical-csp";
import { publicSellerSalesRightsGranted } from "@/lib/platform/public-seller-application-review";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { resolveAcademyLearnerAccess } from "@/lib/certified-sales-partner/academy/learner-access";
import type { SellerApplicationStatusLabels } from "@/components/app/sales-partner-commercial/SellerApplicationStatusPanel";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function sellerApplicationLabels(
  t: (key: string) => string,
): SellerApplicationStatusLabels {
  const ns = "customerApp.portalStructure.sellerApplication";
  return {
    title: t(`${ns}.title`),
    intro: t(`${ns}.intro`),
    statusLabel: t(`${ns}.statusLabel`),
    companyLabel: t(`${ns}.companyLabel`),
    companyUnavailable: t(`${ns}.companyUnavailable`),
    payoutTitle: t(`${ns}.payoutTitle`),
    payoutBody: t(`${ns}.payoutBody`),
    payoutCta: t(`${ns}.payoutCta`),
    academyTitle: t(`${ns}.academyTitle`),
    academyBody: t(`${ns}.academyBody`),
    academyProgress: t(`${ns}.academyProgress`),
    academyCta: t(`${ns}.academyCta`),
    nextTitle: t(`${ns}.nextTitle`),
    nextPending: t(`${ns}.nextPending`),
    nextNeedsInformation: t(`${ns}.nextNeedsInformation`),
    nextApproved: t(`${ns}.nextApproved`),
    nextCertified: t(`${ns}.nextCertified`),
    cancelledTitle: t(`${ns}.cancelledTitle`),
    cancelledBody: t(`${ns}.cancelledBody`),
    productsCta: t(`${ns}.productsCta`),
    nextProducts: t(`${ns}.nextProducts`),
  };
}

export default async function SalesPartnerOverviewPage({ searchParams }: PageProps) {
  const ctx = await loadCommercialSalesPartnerPage();
  if (ctx.mode === "unauthorized") {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      redirect("/login?next=/app/sales-partner");
    }
    const profile = await loadPublicSellerCanonicalProfile(user.id);
    if (profile && publicSellerRegistryCancelled(profile)) {
      const locale = await getLocale();
      const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
      const t = createTranslator(dict);
      return (
        <SellerApplicationStatusPanel
          labels={sellerApplicationLabels(t)}
          statusLabel={t("customerApp.portalStructure.sellerApplication.statuses.cancelled")}
          partnerStatus="cancelled"
          companyName={profile.companyName}
          trainingProgressPct={profile.trainingProgressPct}
          registryCancelled
          salesRightsOpen={false}
          locale={locale}
        />
      );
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
    const locale = await getLocale();
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    const profile = user ? await loadPublicSellerCanonicalProfile(user.id) : null;
    const registryCancelled = Boolean(
      profile?.organizationId && !publicSellerRegistryEligible(profile),
    );
    const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure", "growthPartners"]);
    const t = createTranslator(dict);
    const labels = buildSalesPartnerCommercialLabels(t);
    const growModel = buildGrowWithAipifyModel({ audience: "seller", access: null });
    if (profile) {
      const ns = "customerApp.portalStructure.sellerApplication";
      const statusKey = `${ns}.statuses.${(profile.partnerStatus ?? "pending").toLowerCase()}`;
      const statusLabel = t(statusKey);
      return (
        <div className="space-y-6">
          <SellerApplicationStatusPanel
            labels={sellerApplicationLabels(t)}
            statusLabel={statusLabel.startsWith("customerApp.") ? t(`${ns}.statuses.pending`) : statusLabel}
            partnerStatus={profile.partnerStatus}
            companyName={profile.companyName}
            trainingProgressPct={profile.trainingProgressPct}
            registryCancelled={registryCancelled}
            salesRightsOpen={publicSellerSalesRightsGranted(
              profile.partnerStatus,
              profile.certificationStatus,
            )}
            locale={locale}
          />
          <SalesPartnerGrowWithAipifyPanel labels={labels} model={growModel} />
        </div>
      );
    }
    return <SalesPartnerGrowWithAipifyPanel labels={labels} model={growModel} />;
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
