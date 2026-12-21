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
import { customerFacingPlanLabel, sellerOnlyHomeEntitlement } from "@/lib/app/foundation-product-card";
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
import {
  personalSellerJourneyActive,
  resolvePersonalSellerJourney,
} from "@/lib/app/personal-seller-journey";
import { loadSellerRecruiterName } from "@/lib/app/load-seller-recruiter-name";
import { sellerApplicantFirstName } from "@/lib/growth-partner-signup/submit-auth";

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
  let approvedSellerTraining = false;
  let sellerHomeName: string | null = null;
  let sellerRecruiterName: string | null = null;
  let sellerWorkspaceName: string | null = null;
  let sellerOnlyWithoutPaidPlan = false;
  let sellerJourneyStage: ReturnType<typeof resolvePersonalSellerJourney>["stage"] = "none";
  let sellerCertified = false;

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
      const recruiterName = sellerProfile ? await loadSellerRecruiterName() : null;
      const journey = resolvePersonalSellerJourney(sellerProfile, recruiterName);
      sellerJourneyStage = journey.stage;
      approvedSellerTraining = journey.stage === "approved_training";
      sellerCertified = journey.stage === "certified";
      sellerHomeName = sellerApplicantFirstName(journey.fullName ?? "") || journey.fullName;
      sellerRecruiterName = journey.recruiterName;
      sellerWorkspaceName = sellerProfile?.companyName?.trim() || null;
    }

    if (context.state === "database_execution_error") {
      criticalFailure = true;
    } else if (context.state === "ready") {
      organizationName =
        context.workspace_name ?? context.licensed_to ?? sellerWorkspaceName ?? null;
      sellerOnlyWithoutPaidPlan =
        personalSellerJourneyActive(sellerJourneyStage) && context.has_app_access !== true;
      planLabel = sellerOnlyWithoutPaidPlan ? null : context.plan_name ?? null;
      licenseStatusLabel = pendingSellerApplication
        ? t("customerApp.portalStructure.sellerApplication.homeStatus")
        : approvedSellerTraining
          ? t("customerApp.portalStructure.accountProfile.approvedCertificationRequired")
          : sellerCertified
            ? t("customerApp.portalStructure.sellerApplication.statuses.certified")
            : presentWorkspaceLicenseStatusLabel(context.license_status, t);
      licenseStatusTone = pendingSellerApplication || approvedSellerTraining
        ? "amber"
        : sellerCertified
          ? "emerald"
          : workspaceLicenseStatusTone(context.license_status);
      kompisBedriftAvailable = sellerOnlyHomeEntitlement(
        isModuleUsableInSnapshot(accessSnapshot, "kompis_bedrift"),
        sellerOnlyWithoutPaidPlan,
      );

      // Optional attention only — must not block core home identity above.
      try {
        websiteKompisAvailable = sellerOnlyHomeEntitlement(
          await loadWebsiteKompisEntitlementForAppTenant(supabase, context.customer_id),
          sellerOnlyWithoutPaidPlan,
        );
      } catch {
        websiteKompisAvailable = sellerOnlyHomeEntitlement(null, sellerOnlyWithoutPaidPlan);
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
    } else if (personalSellerJourneyActive(sellerJourneyStage)) {
      organizationName = sellerWorkspaceName;
      sellerOnlyWithoutPaidPlan = true;
      planLabel = null;
      licenseStatusLabel = pendingSellerApplication
        ? t("customerApp.portalStructure.sellerApplication.homeStatus")
        : sellerCertified
          ? t("customerApp.portalStructure.sellerApplication.statuses.certified")
          : t("customerApp.portalStructure.accountProfile.approvedCertificationRequired");
      licenseStatusTone = sellerCertified ? "emerald" : "amber";
      websiteKompisAvailable = sellerOnlyHomeEntitlement(websiteKompisAvailable, true);
      kompisBedriftAvailable = sellerOnlyHomeEntitlement(kompisBedriftAvailable, true);
    }

    const companyName = profile?.company.name ?? organizationName ?? "";
    const fullName = profile?.user.full_name?.trim() ?? "";
    if (fullName && !isGenericProfileName(fullName, companyName)) {
      profileName = fullName;
    }
    viewerRole = profile?.user.role ?? null;
    const freeLicenseStatus = await readDirectFreeKompisWebStatus(supabase);
    showFreeWelcome =
      isActiveFreeKompisWebLicense(freeLicenseStatus) &&
      !pendingSellerApplication &&
      !approvedSellerTraining &&
      !sellerCertified;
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
            : approvedSellerTraining
              ? t("customerApp.portalStructure.accountProfile.approvedCertificationRequired")
              : licenseStatusLabel
        }
        licenseStatusTone={pendingSellerApplication || approvedSellerTraining ? "amber" : licenseStatusTone}
        attentionItems={attentionItems}
        helpHref="/app/support/knowledge"
        hideCustomerBillingActions={pendingSellerApplication || sellerOnlyWithoutPaidPlan}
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
        approvedSellerHome={
          approvedSellerTraining || sellerCertified
            ? {
                title: sellerCertified
                  ? t("shell.appGrowth.sellerCertifiedTitle")
                  : sellerHomeName
                    ? t("shell.appGrowth.homeApprovedTitle").replace("{name}", sellerHomeName)
                    : t("shell.appGrowth.homeApprovedTitleFallback"),
                body: sellerCertified
                  ? t("shell.appGrowth.sellerCertifiedBody")
                  : t("shell.appGrowth.homeApprovedBody")
                      .replace("{name}", sellerHomeName || "")
                      .replace(
                        "{company}",
                        sellerRecruiterName ||
                          t("customerApp.portalStructure.sellerApplication.companyUnavailable"),
                      ),
                cta: sellerCertified
                  ? t("shell.appGrowth.sellerCertifiedCta")
                  : t("shell.appGrowth.homeApprovedCta"),
                href: sellerCertified ? "/app/sales-partner" : "/app/sales-partner/academy",
                contextLabel: t("shell.appGrowth.homeApprovedContext"),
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
            showSellerCard={!pendingSellerApplication && !approvedSellerTraining && !sellerCertified}
            showAcademyCta={false}
            labels={{
              sellerTitle: t("shell.appGrowth.sellerTitle"),
              sellerBody: t("shell.appGrowth.sellerBody"),
              sellerCta: t("shell.appGrowth.sellerCta"),
              sellerPendingTitle: t("shell.appGrowth.sellerPendingTitle"),
              sellerPendingBody: t("shell.appGrowth.sellerPendingBody"),
              sellerPendingCta: t("shell.appGrowth.sellerPendingCta"),
              sellerApprovedTitle: t("shell.appGrowth.sellerApprovedTitle"),
              sellerApprovedBody: t("shell.appGrowth.sellerApprovedBody"),
              sellerApprovedCta: t("shell.appGrowth.sellerApprovedCta"),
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
