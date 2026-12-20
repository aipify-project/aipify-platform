import { AppFreeAccountWelcome } from "@/components/app/bootstrap/AppFreeAccountWelcome";
import { AppErrorState, AppContentWidth } from "@/components/app/design";
import { AppGrowthRecommendations } from "@/components/app/growth/AppGrowthRecommendations";
import { AppFoundationDashboard } from "@/components/app/foundation/AppFoundationDashboard";
import { buildFoundationDashboardLabels } from "@/lib/app/foundation-dashboard-labels";
import {
  buildWebsiteKompisConnectionAttention,
  resolveWelcomeGreetingHour,
} from "@/lib/app/foundation-home-attention";
import { createClient } from "@/lib/supabase/server";
import { getCustomerAppDictionaryForSplits, getDictionary } from "@/lib/i18n/get-dictionary";
import {
  presentWorkspaceLicenseStatusLabel,
  workspaceLicenseStatusTone,
} from "@/lib/app-workspace-dashboard";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { customerFacingPlanLabel } from "@/lib/app/foundation-product-card";
import { isModuleUsableInSnapshot } from "@/lib/core/access-control-plane";
import { loadRequestAccessControlPlaneSnapshot } from "@/lib/core/access-control-plane/load-snapshot-request";
import { loadWebsiteKompisEntitlementForAppTenant } from "@/lib/marketing/website-kompis-licensed-availability-server";
import { getRequestAppOrganizationContext } from "@/lib/tenant/request-organization-context";
import { getDashboardProfile } from "@/lib/tenant/get-profile";
import { isGenericProfileName } from "@/lib/app/profile-display";
import { loadWebsiteKompisConnectionSummary } from "@/lib/website-kompis-connection/load-summary";
import {
  isActiveFreeKompisWebLicense,
} from "@/lib/registration/direct-free-customer";
import { readDirectFreeKompisWebStatus } from "@/lib/registration/ensure-direct-free-customer";
import { tryLoadPublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import { publicSellerPendingReview } from "@/lib/sales-partner-commercial-product/seller-application-panel-model";

/** Authenticated APP Home — personal workspace overview (not Kompis Web). */
export default async function AppPortalHomePage() {
  const locale = await getLocale();
  const [customerDict, licenseDict] = await Promise.all([
    getCustomerAppDictionaryForSplits(locale, ["portalStructure", "core"]),
    getDictionary(locale, ["license", "shell"]),
  ]);
  const dict = { ...customerDict, ...licenseDict };
  const t = createTranslator(dict);
  const labels = buildFoundationDashboardLabels(t);

  let organizationName: string | null = null;
  let profileName: string | null = null;
  let planLabel: string | null = null;
  let licenseStatusLabel: string | null = null;
  let licenseStatusTone: "emerald" | "amber" | "slate" = "slate";
  let websiteKompisAvailable: boolean | null = null;
  let kompisBedriftAvailable: boolean | null = null;
  let attentionItems = buildWebsiteKompisConnectionAttention(null, null);
  let criticalFailure = false;

  const greetingPeriod = resolveWelcomeGreetingHour(new Date().getUTCHours());
  let viewerRole: string | null = null;
  let showFreeWelcome = false;
  let showWebsiteNotConnected = false;
  let pendingSellerApplication = false;
  let sellerApplicationRef: string | null = null;

  try {
    const supabase = await createClient();
    // Share org context + access snapshot with layout (React cache single-flight).
    const [{ context }, profile, accessSnapshot, sessionUser] = await Promise.all([
      getRequestAppOrganizationContext(),
      getDashboardProfile(supabase),
      loadRequestAccessControlPlaneSnapshot(),
      supabase.auth.getUser().then((result) => result.data.user),
    ]);
    if (sessionUser) {
      const sellerProfileRead = await tryLoadPublicSellerCanonicalProfile(sessionUser.id);
      if (!sellerProfileRead.ok) {
        criticalFailure = true;
      }
      const sellerProfile = sellerProfileRead.profile;
      pendingSellerApplication = Boolean(sellerProfile && publicSellerPendingReview(sellerProfile));
      sellerApplicationRef = sellerProfile?.applicationReference ?? null;
    }

    if (context.state === "database_execution_error") {
      criticalFailure = true;
    } else if (context.state === "ready") {
      organizationName = context.workspace_name ?? context.licensed_to ?? null;
      planLabel = context.plan_name ?? null;
      licenseStatusLabel = pendingSellerApplication
        ? t("customerApp.portalStructure.sellerApplication.homeStatus")
        : presentWorkspaceLicenseStatusLabel(context.license_status, t);
      licenseStatusTone = pendingSellerApplication
        ? "amber"
        : workspaceLicenseStatusTone(context.license_status);
      kompisBedriftAvailable = isModuleUsableInSnapshot(accessSnapshot, "kompis_bedrift");

      // Optional attention only — must not block core home identity above.
      try {
        websiteKompisAvailable = await loadWebsiteKompisEntitlementForAppTenant(
          supabase,
          context.customer_id,
        );
      } catch {
        websiteKompisAvailable = null;
      }
      if (websiteKompisAvailable === true) {
        try {
          const summary = await loadWebsiteKompisConnectionSummary(supabase);
          if (!summary.accessDenied) {
            attentionItems = buildWebsiteKompisConnectionAttention(
              websiteKompisAvailable,
              summary.summary.aggregate,
              {
                domainCount: summary.summary.activeDomainCount,
                pendingDomainCount: summary.summary.pendingDomainCount,
              },
            );
          }
        } catch {
          // Attention stays empty when connection summary cannot be read.
        }
      }
    }

    const companyName = profile?.company.name ?? organizationName ?? "";
    const fullName = profile?.user.full_name?.trim() ?? "";
    if (fullName && !isGenericProfileName(fullName, companyName)) {
      profileName = fullName;
    }
    viewerRole = profile?.user.role ?? null;
    const freeLicenseStatus = await readDirectFreeKompisWebStatus(supabase);
    showFreeWelcome = isActiveFreeKompisWebLicense(freeLicenseStatus);
    showWebsiteNotConnected = showFreeWelcome && (freeLicenseStatus.domainCount ?? 0) === 0;
  } catch {
    criticalFailure = true;
    websiteKompisAvailable = null;
    kompisBedriftAvailable = null;
    showFreeWelcome = false;
    showWebsiteNotConnected = false;
  }

  if (criticalFailure) {
    return (
      <AppContentWidth className="relative">
        <AppErrorState
          title={labels.loadErrorTitle}
          description={labels.loadErrorDescription}
          retryLabel={labels.retryLabel}
          returnHref="/app"
          returnLabel={labels.retryLabel}
        />
      </AppContentWidth>
    );
  }

  const employeeOnly = viewerRole === "staff" || viewerRole === "support" || viewerRole === "read_only";

  return (
    <>
      <AppFoundationDashboard
        labels={labels}
        organizationName={organizationName}
        profileName={profileName}
        greetingPeriod={greetingPeriod}
        websiteKompisAvailable={websiteKompisAvailable}
        kompisBedriftAvailable={kompisBedriftAvailable}
        planLabel={customerFacingPlanLabel(planLabel)}
        licenseStatusLabel={
          pendingSellerApplication
            ? t("customerApp.portalStructure.sellerApplication.homeStatus")
            : licenseStatusLabel
        }
        licenseStatusTone={pendingSellerApplication ? "amber" : licenseStatusTone}
        attentionItems={attentionItems}
        helpHref="/app/support/knowledge"
        hideCustomerBillingActions={pendingSellerApplication}
        pendingSellerApplication={
          pendingSellerApplication
            ? {
                title: t("customerApp.portalStructure.sellerApplication.homeAttentionTitle"),
                body: sellerApplicationRef
                  ? t("customerApp.portalStructure.sellerApplication.homeAttentionBody").replace(
                      "{reference}",
                      sellerApplicationRef,
                    )
                  : t("customerApp.portalStructure.sellerApplication.nextPending"),
                cta: t("customerApp.portalStructure.sellerApplication.homeAttentionCta"),
                href: "/app/sales-partner",
                contextLabel: t("customerApp.portalStructure.foundationDashboard.pendingOrgLabel"),
              }
            : null
        }
      />
      {employeeOnly ? null : (
        <AppContentWidth className="relative pb-10">
          {showFreeWelcome ? (
            <AppFreeAccountWelcome
              locale={locale}
              showWebsiteNotConnected={showWebsiteNotConnected}
              labels={{
                title: t("shell.personalWorkspace.title"),
                body: t("shell.personalWorkspace.body"),
                freeLicenseActive: t("shell.personalWorkspace.freeLicenseActive"),
                websiteNotConnected: t("shell.personalWorkspace.websiteNotConnected"),
                connectWebsiteLater: t("shell.personalWorkspace.connectWebsiteLater"),
                openStore: t("shell.personalWorkspace.openStore"),
                openProfile: t("shell.personalWorkspace.openProfile"),
                becomeSeller: t("shell.personalWorkspace.becomeSeller"),
                askKompis: t("shell.personalWorkspace.askKompis"),
              }}
            />
          ) : null}
          <AppGrowthRecommendations
            locale={locale}
            showSellerCard={!pendingSellerApplication}
            showAcademyCta={false}
            labels={{
              sellerTitle: t("shell.appGrowth.sellerTitle"),
              sellerBody: t("shell.appGrowth.sellerBody"),
              sellerCta: t("shell.appGrowth.sellerCta"),
              sellerPendingTitle: t("shell.appGrowth.sellerPendingTitle"),
              sellerPendingBody: t("shell.appGrowth.sellerPendingBody"),
              sellerPendingCta: t("shell.appGrowth.sellerPendingCta"),
              sellerCertifiedTitle: t("shell.appGrowth.sellerCertifiedTitle"),
              sellerCertifiedBody: t("shell.appGrowth.sellerCertifiedBody"),
              sellerCertifiedCta: t("shell.appGrowth.sellerCertifiedCta"),
              sellerBlockedTitle: t("shell.appGrowth.sellerBlockedTitle"),
              sellerBlockedBody: t("shell.appGrowth.sellerBlockedBody"),
              sellerBlockedCta: t("shell.appGrowth.sellerBlockedCta"),
              productTitle: t("shell.appGrowth.productTitle"),
              productBody: t("shell.appGrowth.productBody"),
              productCta: t("shell.appGrowth.productCta"),
              academyCta: t("shell.appGrowth.academyCta"),
              dismiss: t("shell.appGrowth.dismiss"),
            }}
          />
        </AppContentWidth>
      )}
    </>
  );
}
