import CustomerPortalGuard from "@/components/app/CustomerPortalGuard";
import { AppTenantBootstrapSurface } from "@/components/app/bootstrap/AppTenantBootstrapSurface";
import { AppPersonalWorkspaceSurface } from "@/components/app/bootstrap/AppPersonalWorkspaceSurface";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import TwoFactorSessionGate from "@/components/auth/TwoFactorSessionGate";
import { DynamicNavigationSuspendedBanner, BusinessPackActivationInProgressBanner, NavigationUseTracker } from "@/components/app/dynamic-navigation";
import { buildBusinessPackActivationGateLabels } from "@/lib/business-pack-activation-gate";
import { getRequestOrganizationBusinessPackActivationGates } from "@/lib/business-pack-activation-gate/request-gates";
import { parseAppPortalFeatureAccess } from "@/lib/app-portal/parse";
import { presentAppNavFromCapabilities } from "@/lib/app-portal/canonical-nav";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import type { AppNavGroupConfig } from "@/lib/app/build-nav";
import DashboardShell from "@/components/dashboard/DashboardShell";
import { UnifiedNotificationFeedProvider } from "@/components/presence/UnifiedNotificationFeedProvider";
import { DashboardProfileProvider } from "@/components/dashboard/DashboardProfileProvider";
import {
  buildLayoutCommandBarLabels,
  buildLayoutCompanionPresenceLabels,
  buildLayoutLicensePanelLabels,
  buildLayoutNotificationCenterLabels,
  buildLayoutVocWidgetLabels,
} from "@/lib/app/layout-shell-labels";
import { buildAppNavSearchIndex, type AppNavSearchEntry } from "@/lib/app/nav-search";
import { customerNavSourcesFromSearchIndex } from "@/lib/command-bar";
import { buildFailClosedAppMenuCapabilityBundle } from "@/lib/core/app-menu-capability";
import { loadAppMenuCapabilityBundle } from "@/lib/core/app-menu-capability/load-bundle";
import { getDynamicAppNavigation, parseDynamicAppNavigation } from "@/lib/dynamic-navigation";
import {
  getAppLayoutDictionary,
  getCustomerAppSplitsOnly,
  getDictionary,
} from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { getPlatformAccessProfile } from "@/lib/portals/separation";
import { buildPwaInstallLabels } from "@/lib/pwa/labels";
import { createClient } from "@/lib/supabase/server";
import {
  isPersonalWorkspaceSurface,
  isSalesPartnerInviteAcceptSurface,
  isSellerAppSurface,
  resolveAppLayoutBranch,
} from "@/lib/tenant/resolve-app-layout-branch";
import { resolveAcademyLearnerAccess } from "@/lib/certified-sales-partner/academy/learner-access";
import {
  publicSellerCancelledRegistryStatusAccess,
  publicSellerExistingApplicationAccess,
  tryLoadPublicSellerCanonicalProfile,
} from "@/lib/platform/public-seller-canonical-csp";
import { publicSellerPendingReview } from "@/lib/sales-partner-commercial-product/seller-application-panel-model";
import {
  resolvePersonalSellerJourney,
  type PersonalSellerJourney,
} from "@/lib/app/personal-seller-journey";
import { getRequestAppOrganizationContext } from "@/lib/tenant/request-organization-context";
import { bindRegistrationAttribution } from "@/lib/registration/bind-registration-attribution";
import {
  ensureDirectFreeAipifyCustomer,
  readDirectFreeKompisWebStatus,
} from "@/lib/registration/ensure-direct-free-customer";
import {
  isActiveFreeKompisWebLicense,
  isSellerContinuationPath,
} from "@/lib/registration/direct-free-customer";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import AnalyticsConsentProvider from "@/components/analytics/AnalyticsConsentProvider";
import { AppLivePresenceProducer } from "@/components/app/live-presence/AppLivePresenceProducer";
import { buildAnalyticsConsentLabels } from "@/lib/product-analytics/consent";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { CUSTOMER_PROFILE_ROUTE } from "@/lib/app/customer-profile/model";
import { APP_PRODUCT_CONTEXT_COOKIE } from "@/lib/app-portal/product-context/constants";
import type { AppProductContextId } from "@/lib/app-portal/product-context/constants";
import { availableProductsFromBundle } from "@/lib/app-portal/product-context/available-from-bundle";
import {
  authorizeProductContext,
  isModuleUsableInSnapshot,
} from "@/lib/core/access-control-plane";
import { loadRequestAccessControlPlaneSnapshot } from "@/lib/core/access-control-plane/load-snapshot-request";
import {
  isKompisBedriftInternalKnowledgePath,
  isKompisBedriftProductPath,
  isKompisWebOperationalPath,
} from "@/lib/core/access-control-plane/tenant-module-lookup";
import { buildPlatformKompisAssistantLabels } from "@/lib/platform-kompis/labels";
import { PlatformKompisAssistantMount } from "@/components/platform/platform-kompis/PlatformKompisAssistantMount";

/** Authenticated app shell — skip build-time static prerender (700+ routes). */
export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  // Parallel dictionary loads — splits-only avoids a second common.json parse (#1014 kept).
  const [layoutDict, customerAppSplits, pwaDict, platformDict, consentDict] = await Promise.all([
    getAppLayoutDictionary(locale),
    getCustomerAppSplitsOnly(locale, ["portalStructure", "companion", "growthPartners"]),
    getDictionary(locale, ["pwa"]),
    getDictionary(locale, ["platform"]),
    getDictionary(locale, ["analyticsConsent"]),
  ]);
  const dict = { ...layoutDict, customerApp: customerAppSplits.customerApp };
  const t = createTranslator(dict);
  const pwaT = createTranslator(pwaDict);
  const pwaLabels = buildPwaInstallLabels(pwaT);
  const platformT = createTranslator(platformDict);
  const appKompisLabels = buildPlatformKompisAssistantLabels(platformT, locale, "app");
  const analyticsConsentLabels = buildAnalyticsConsentLabels(createTranslator(consentDict));
  const failClosedPresented = presentAppNavFromCapabilities(
    buildFailClosedAppMenuCapabilityBundle({
      organizationId: null,
      userId: null,
      role: null,
    }),
    t
  );

  let navGroups = failClosedPresented.navGroups;
  let navConfig = failClosedPresented.navConfig;
  let navSearchIndex: AppNavSearchEntry[] = buildAppNavSearchIndex(
    failClosedPresented.navGroups,
    failClosedPresented.navConfig,
    t
  );
  let mobileNavIds: string[] = [...failClosedPresented.mobileNavIds];
  let activeProduct: AppProductContextId | null = failClosedPresented.activeProduct;
  let availableProducts: AppProductContextId[] = [];
  let suspendedNotice: string | null = null;
  let showActivationBanner = false;
  const activationLabels = buildBusinessPackActivationGateLabels(t);

  const cookieStore = await cookies();
  const headerStore = await headers();
  const requestPathname = headerStore.get("x-pathname") ?? "/app";
  const productCookie = cookieStore.get(APP_PRODUCT_CONTEXT_COOKIE)?.value ?? null;

  function applyBusinessPackSettingsNavLock(groups: AppNavGroupConfig[]): AppNavGroupConfig[] {
    const lockHint = t("customerApp.portalStructure.businessPackSettings.navRequiresUpgrade");
    return groups.map((group) => ({
      ...group,
      items: group.items.map((item) =>
        item.id === "businessPackSettings"
          ? { ...item, locked: true, accessHint: lockHint }
          : item
      ),
    }));
  }

  const supabase = await createClient();
  const sessionUser = await getAuthenticatedUserFromSession(supabase);
  if (sessionUser && !isSellerContinuationPath(requestPathname) && !isSellerAppSurface(requestPathname)) {
    const ensured = await ensureDirectFreeAipifyCustomer(supabase);
    if (ensured.organizationId) {
      await bindRegistrationAttribution({
        payload: { organization_id: ensured.organizationId },
        cookieHeader: headerStore.get("cookie"),
        customerAuthUserId: sessionUser.id,
      });
    }
  }
  const [{ context: orgContext }, platformAccess] = await Promise.all([
    getRequestAppOrganizationContext(),
    getPlatformAccessProfile(supabase),
  ]);
  const freeLicenseStatus = sessionUser
    ? await readDirectFreeKompisWebStatus(supabase)
    : null;
  const showFreeLicense = freeLicenseStatus
    ? isActiveFreeKompisWebLicense(freeLicenseStatus)
    : false;
  const layoutBranch = resolveAppLayoutBranch({
    state: orgContext.state,
    hasPlatformAccess: platformAccess.isPlatformAdmin,
    pathname: requestPathname,
  });
  const serverWorkspaceName =
    orgContext.state === "ready"
      ? orgContext.workspace_name?.trim() || orgContext.licensed_to?.trim() || null
      : null;

  if (layoutBranch === "platform") {
    redirect("/platform");
  }

  let sellerPanelAllowed = false;
  let academyLearnerAllowed = false;
  let cancelledSellerStatusVisible = false;
  let existingSellerApplicationVisible = false;
  let pendingSellerApplication = false;
  let personalSellerJourney: PersonalSellerJourney = resolvePersonalSellerJourney(null);
  if (sessionUser) {
    const sellerAccess = await resolveCommercialPanelAccess({
      prefer: "auto",
      includeMembershipSummary: false,
    });
    const sellerProfileRead = await tryLoadPublicSellerCanonicalProfile(sessionUser.id);
    const sellerProfile = sellerProfileRead.profile;
    pendingSellerApplication = Boolean(sellerProfile && publicSellerPendingReview(sellerProfile));
    personalSellerJourney = resolvePersonalSellerJourney(sellerProfile);
    sellerPanelAllowed = sellerAccess.kind === "allowed" && !pendingSellerApplication;
    existingSellerApplicationVisible = Boolean(sellerProfile);
    if (!sellerPanelAllowed) {
      try {
        cancelledSellerStatusVisible = await publicSellerCancelledRegistryStatusAccess(sessionUser.id);
      } catch {
        cancelledSellerStatusVisible = false;
      }
      academyLearnerAllowed = (
        await resolveAcademyLearnerAccess({ supabase, authUserId: sessionUser.id })
      ).allowed;
    }
  }

  const sellerStatusSurface =
    sellerPanelAllowed || cancelledSellerStatusVisible || existingSellerApplicationVisible;
  const sellerWorkspaceUnready = orgContext.state !== "ready";
  const sellerJourneyRequired =
    sellerStatusSurface &&
    (cancelledSellerStatusVisible ||
      layoutBranch === "personal" ||
      layoutBranch === "bootstrap" ||
      sellerWorkspaceUnready);
  const sellerNavRequired =
    sellerPanelAllowed ||
    cancelledSellerStatusVisible ||
    existingSellerApplicationVisible ||
    pendingSellerApplication ||
    academyLearnerAllowed;
  const sellerNeedsAppShell =
    layoutBranch !== "shell" &&
    (sellerStatusSurface ||
      academyLearnerAllowed ||
      isSalesPartnerInviteAcceptSurface(requestPathname));
  const applySellerNav =
    sellerNavRequired &&
    (sellerNeedsAppShell ||
      (layoutBranch === "shell" &&
        (cancelledSellerStatusVisible || sellerWorkspaceUnready)));

  if (sellerJourneyRequired && !isSellerAppSurface(requestPathname)) {
    redirect("/app/sales-partner");
  }

  const salesPartnerGuestSurface =
    isSellerAppSurface(requestPathname) && layoutBranch !== "shell" && !sellerNeedsAppShell;
  const personalGuestSurface =
    layoutBranch === "personal" && isPersonalWorkspaceSurface(requestPathname);
  const personalWorkspaceLabels = {
    title: t("shell.personalWorkspace.title"),
    body: t("shell.personalWorkspace.body"),
    connectWebsiteLater: t("shell.personalWorkspace.connectWebsiteLater"),
    openStore: t("shell.personalWorkspace.openStore"),
    becomeSeller: t("shell.personalWorkspace.becomeSeller"),
    completeWorkspace: t("shell.licenseSidebar.completeWorkspace"),
    askKompis: t("shell.personalWorkspace.askKompis"),
    openProfile: t("shell.personalWorkspace.openProfile"),
    freeLicenseActive: t("shell.personalWorkspace.freeLicenseActive"),
    websiteNotConnected: t("shell.personalWorkspace.websiteNotConnected"),
    showFreeLicense,
    showWebsiteNotConnected: showFreeLicense && (freeLicenseStatus?.domainCount ?? 0) === 0,
    locale,
    growth: {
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
    },
    country: {
      title: t("shell.appGrowth.countryTitle"),
      body: t("customerApp.portalStructure.accountProfile.countryStartBody"),
      askKompis: t("shell.personalWorkspace.askKompis"),
      fallback: t("shell.appGrowth.countryFallback"),
      sourceChecked: t("shell.appGrowth.sourceChecked"),
      missingCountry: t("shell.appGrowth.missingCountry"),
      chooseCountry: t("shell.appGrowth.chooseCountry"),
      countryLabel: t("shell.appGrowth.countryLabel"),
      saveCountry: t("shell.appGrowth.saveCountry"),
      saved: t("shell.appGrowth.saved"),
      saveFailed: t("shell.appGrowth.saveFailed"),
      legalCountryNote: t("shell.appGrowth.legalCountryNote"),
      disclaimer: t("shell.appGrowth.disclaimer"),
      norwayHint: t("shell.appGrowth.norwayHint"),
    },
  };
  const bootstrapState =
    orgContext.state === "selection_required" ? "selection_required" : "membership_missing";
  const bootstrapLabels = {
    titleSelectionRequired: t("shell.multiTenantArchitecture.organizationSwitcher"),
    messageSelectionRequired: t("shell.licenseSidebar.organizationMissing"),
    titleMembershipMissing: t("shell.licenseSidebar.organizationMissing"),
    messageMembershipMissing: t("shell.licenseSidebar.contextUnavailable"),
    selectOrganization: t("shell.multiTenantArchitecture.yourOrganizations"),
    switching: t("shell.multiTenantArchitecture.switchingOrganization"),
    switchFailed: t("shell.languageSelector.switchFailed"),
    retry: t("shell.languageSelector.retry"),
    freeAccountTitle: t("shell.licenseSidebar.freeAccountTitle"),
    freeAccountMessage: t("shell.licenseSidebar.freeAccountMessage"),
    completeWorkspace: t("shell.licenseSidebar.completeWorkspace"),
    openSellerApplication: t("shell.licenseSidebar.openSellerApplication"),
  };

  if (layoutBranch === "shell" || sellerNeedsAppShell) {
    // Isolate secondary reads: one failed helper must not wipe an already-resolved capability nav.
    const [capabilityResult, accessResult, activationResult, featureAccessResult, dynamicResult] =
      await Promise.allSettled([
        loadAppMenuCapabilityBundle(supabase),
        loadRequestAccessControlPlaneSnapshot(),
        // Request-scoped: shares flight with capability bundle.
        getRequestOrganizationBusinessPackActivationGates(),
        supabase.rpc("get_app_portal_feature_access", { p_feature: "business_packs" }),
        getDynamicAppNavigation(supabase),
      ]);

    const capabilityBundle =
      capabilityResult.status === "fulfilled"
        ? capabilityResult.value
        : buildFailClosedAppMenuCapabilityBundle({
            organizationId: orgContext.organization_id,
            userId: null,
            role: orgContext.organization_role ?? orgContext.user_role,
          });
    const accessSnapshot =
      accessResult.status === "fulfilled" ? accessResult.value : null;
    const activationGates =
      activationResult.status === "fulfilled"
        ? activationResult.value
        : ({ found: false as const });
    const featureAccessRaw =
      featureAccessResult.status === "fulfilled" ? featureAccessResult.value : null;
    const dynamicRaw = dynamicResult.status === "fulfilled" ? dynamicResult.value : null;

    try {
      if (
        accessSnapshot &&
        (isKompisBedriftProductPath(requestPathname) ||
          isKompisBedriftInternalKnowledgePath(requestPathname)) &&
        !isModuleUsableInSnapshot(accessSnapshot, "kompis_bedrift")
      ) {
        redirect("/app");
      }

      const fromCapabilities = availableProductsFromBundle(capabilityBundle);
      if (accessSnapshot) {
        const authz = authorizeProductContext({
          snapshot: accessSnapshot,
          pathname: requestPathname,
          cookieValue: productCookie,
        });
        if (authz.pathDenied && isKompisWebOperationalPath(requestPathname)) {
          redirect("/app");
        }
        availableProducts = authz.availableProducts.filter((id) => fromCapabilities.includes(id));
        activeProduct =
          authz.activeProduct && availableProducts.includes(authz.activeProduct)
            ? authz.activeProduct
            : availableProducts[0] ?? null;
      } else {
        availableProducts = fromCapabilities;
        activeProduct = availableProducts[0] ?? null;
      }

      const presented = presentAppNavFromCapabilities(capabilityBundle, t, {
        activeProduct,
      });
      navGroups = presented.navGroups;
      navConfig = presented.navConfig;
      mobileNavIds = presented.mobileNavIds;
      activeProduct = presented.activeProduct;
      navSearchIndex = buildAppNavSearchIndex(navGroups, navConfig, t);

      if (applySellerNav) {
        const sellerPresented = presentAppNavFromCapabilities(capabilityBundle, t, {
          salesPartnerAuthorized: pendingSellerApplication
            ? capabilityBundle.salesPartnerCommercialAuthorized === true
            : capabilityBundle.growthPartnersAuthorized === true ||
              capabilityBundle.salesPartnerCommercialAuthorized === true ||
              capabilityBundle.merchantSellerAuthorized === true,
          growthPartnersAuthorized:
            pendingSellerApplication ? false : capabilityBundle.growthPartnersAuthorized === true,
          salesPartnerCommercialAuthorized:
            capabilityBundle.salesPartnerCommercialAuthorized === true,
          merchantSellerAuthorized: capabilityBundle.merchantSellerAuthorized === true,
          pendingSellerApplication,
        });
        navGroups = sellerPresented.navGroups;
        navConfig = sellerPresented.navConfig;
        mobileNavIds = sellerPresented.mobileNavIds;
        navSearchIndex = buildAppNavSearchIndex(navGroups, navConfig, t);
      }

      showActivationBanner =
        activationGates.found === true &&
        (activationGates.items?.some((item) =>
          ["pending_activation", "validating"].includes(item.activation_status),
        ) ?? false);

      const featureAccess =
        featureAccessRaw && !featureAccessRaw.error
          ? parseAppPortalFeatureAccess(featureAccessRaw.data)
          : null;
      if (featureAccess?.upgrade_required) {
        navGroups = applyBusinessPackSettingsNavLock(navGroups);
        navConfig = navConfig.map((item) =>
          item.id === "businessPackSettings"
            ? {
                ...item,
                locked: true,
                accessHint: t("customerApp.portalStructure.businessPackSettings.navRequiresUpgrade"),
              }
            : item,
        );
      }

      if (dynamicRaw) {
        const dynamicNav = parseDynamicAppNavigation(dynamicRaw);
        if (dynamicNav?.suspended && dynamicNav.suspended_notice) {
          suspendedNotice = dynamicNav.suspended_notice;
        }
      }
    } catch {
      if (
        isKompisBedriftProductPath(requestPathname) ||
        isKompisBedriftInternalKnowledgePath(requestPathname) ||
        isKompisWebOperationalPath(requestPathname)
      ) {
        redirect("/app");
      }
      const closedBundle = buildFailClosedAppMenuCapabilityBundle({
        organizationId: orgContext.organization_id,
        userId: null,
        role: orgContext.organization_role ?? orgContext.user_role,
      });
      availableProducts = availableProductsFromBundle(closedBundle);
      activeProduct = availableProducts[0] ?? null;
      const closed = presentAppNavFromCapabilities(closedBundle, t, { activeProduct });
      navGroups = closed.navGroups;
      navConfig = closed.navConfig;
      mobileNavIds = closed.mobileNavIds;
      activeProduct = closed.activeProduct;
      navSearchIndex = buildAppNavSearchIndex(navGroups, navConfig, t);
      if (applySellerNav) {
        const sellerPresented = presentAppNavFromCapabilities(closedBundle, t, {
          salesPartnerAuthorized: pendingSellerApplication
            ? closedBundle.salesPartnerCommercialAuthorized === true
            : closedBundle.growthPartnersAuthorized === true ||
              closedBundle.salesPartnerCommercialAuthorized === true ||
              closedBundle.merchantSellerAuthorized === true,
          growthPartnersAuthorized:
            pendingSellerApplication ? false : closedBundle.growthPartnersAuthorized === true,
          salesPartnerCommercialAuthorized:
            closedBundle.salesPartnerCommercialAuthorized === true,
          merchantSellerAuthorized: closedBundle.merchantSellerAuthorized === true,
          pendingSellerApplication,
        });
        navGroups = sellerPresented.navGroups;
        navConfig = sellerPresented.navConfig;
        mobileNavIds = sellerPresented.mobileNavIds;
        navSearchIndex = buildAppNavSearchIndex(navGroups, navConfig, t);
      }
    }
  }

  return (
    <AnalyticsConsentProvider
      labels={analyticsConsentLabels}
      privacyHref="/privacy"
      hideFloatingSettingsTrigger
    >
    <CustomerPortalGuard loadingLabel={t("common.loadingState.preparingContent")}>
      <TwoFactorSessionGate loadingLabel={t("common.loadingState.preparingContent")}>
      {salesPartnerGuestSurface ? (
        <UnifiedNotificationFeedProvider labels={buildLayoutNotificationCenterLabels(t)}>
          <div className="min-h-screen bg-white">{children}</div>
        </UnifiedNotificationFeedProvider>
      ) : layoutBranch === "personal" && !sellerNeedsAppShell ? (
        <div className="min-h-screen bg-white">
          {personalGuestSurface &&
          (requestPathname.startsWith("/app/store") ||
            requestPathname === "/app/profile" ||
            requestPathname.startsWith("/app/profile/") ||
            requestPathname === "/app/settings/company-profile" ||
            requestPathname === "/app/support/knowledge" ||
            requestPathname.startsWith("/app/support/knowledge/") ||
            requestPathname === "/app/academy" ||
            requestPathname.startsWith("/app/academy/courses/")) ? (
            <div className={AppLayoutClasses.page}>
              {children}
            </div>
          ) : (
            <AppPersonalWorkspaceSurface labels={personalWorkspaceLabels} />
          )}
          <PlatformKompisAssistantMount
            labels={appKompisLabels}
            workspace="app"
            locale={locale}
          />
        </div>
      ) : layoutBranch === "bootstrap" && !sellerNeedsAppShell ? (
        <AppTenantBootstrapSurface state={bootstrapState} labels={bootstrapLabels} />
      ) : (
      <DashboardProfileProvider>
        <DashboardShell
          appName={t("common.appName")}
          planName={t("shell.sidebar.plan")}
          shellLabel={t("shell.sidebar.workspaceControlCenter")}
          searchPlaceholder={t("shell.search")}
          companySelectorLabel={t("shell.topbar.companySelector")}
          notificationsLabel={t("shell.topbar.notifications")}
          profileFallbackName={t("shell.topbar.profileFallback")}
          companyFallbackName={t("shell.topbar.companyFallback")}
          companyNameOverride={serverWorkspaceName ?? undefined}
          signOutLabel={t("shell.signOut")}
          sellerApplicationPending={pendingSellerApplication}
          personalSellerJourney={
            personalSellerJourney.stage === "none"
              ? null
              : {
                  stage: personalSellerJourney.stage,
                  certificationStatus: personalSellerJourney.certificationStatus,
                }
          }
          roleDisplayOverride={
            pendingSellerApplication
              ? t("customerApp.portalStructure.accountProfile.roleSellerApplicant")
              : existingSellerApplicationVisible
                ? t("customerApp.portalStructure.accountProfile.roleSeller")
                : null
          }
          roleLabels={{
            owner: t("shell.roles.owner"),
            admin: t("shell.roles.admin"),
            support: t("shell.roles.support"),
            staff: t("shell.roles.staff"),
            read_only: t("shell.roles.read_only"),
            super_admin: t("shell.roles.super_admin"),
            platform_support: t("shell.roles.platform_support"),
            manager: t("shell.roles.manager"),
            growth_partner: t("shell.roles.growth_partner"),
            moderator: t("shell.roles.moderator"),
            member: t("shell.roles.member"),
          }}
          navConfig={navConfig}
          navGroups={navGroups}
          navSearchIndex={navSearchIndex}
          navSearchNoResultsLabel={t("shell.navSearch.noResults")}
          navSearchHint={t("shell.navSearch.hint")}
          navSearchResultsLabel={t("shell.navSearch.results")}
          shellVariant="customer"
          mobileNavIds={mobileNavIds}
          licensePanelLabels={{
            ...buildLayoutLicensePanelLabels(t),
            privacySettingsOpen: analyticsConsentLabels.privacySettingsOpen,
          }}
          companionPresenceLabels={buildLayoutCompanionPresenceLabels(t)}
          voiceOfCustomerLabels={buildLayoutVocWidgetLabels(t)}
          notificationCenterLabels={buildLayoutNotificationCenterLabels(t)}
          locale={locale}
          organizationSwitcherLabels={{
            label: t("shell.multiTenantArchitecture.organizationSwitcher"),
            switching: t("shell.multiTenantArchitecture.switchingOrganization"),
          }}
          productContext={{
            activeProduct,
            availableProducts,
            labels: {
              label: t("customerApp.portalStructure.productContext.label"),
              activeProduct: t("customerApp.portalStructure.productContext.activeProduct"),
              switchProduct: t("customerApp.portalStructure.productContext.switchProduct"),
              kompisWeb: t("customerApp.portalStructure.navGroups.kompisWeb"),
              kompisBedrift: t("customerApp.portalStructure.navGroups.kompisBedrift"),
              singleContextHint: t("customerApp.portalStructure.productContext.singleContextHint"),
              close: t("customerApp.portalStructure.productContext.close"),
            },
          }}
          languageSelectorLabels={{
            label: t("shell.languageSelector.label"),
            activeLanguage: t("shell.languageSelector.activeLanguage"),
            changeLanguage: t("shell.languageSelector.changeLanguage"),
            switchFailed: t("shell.languageSelector.switchFailed"),
            retry: t("shell.languageSelector.retry"),
            openMenu: t("shell.languageSelector.openMenu"),
          }}
          shellUiLabels={{
            openMenu: t("shell.mobile.openMenu"),
            closeMenu: t("shell.mobile.closeMenu"),
            mobileNavigation: t("shell.mobile.navigation"),
          }}
          twoFactorBadgeLabels={{
            enabled: t("shell.twoFactor.badge.enabled"),
            required: t("shell.twoFactor.badge.required"),
          }}
          commandBar={{
            portal: "customer",
            labels: buildLayoutCommandBarLabels(t),
            navSources: customerNavSourcesFromSearchIndex(navSearchIndex),
          }}
          pwaLabels={pwaLabels}
          customerProfileLink={{
            href: CUSTOMER_PROFILE_ROUTE,
            label: t("shell.sidebar.customerProfile"),
          }}
          // Kundeservice stays under Administrasjon only — no footer duplicate (V8).
          supportContactLink={{
            href: "/app/support/requests?new=1",
            label: t("shell.topbar.contactSupport"),
          }}
          companionButton={
            <PlatformKompisAssistantMount
              labels={appKompisLabels}
              workspace="app"
              locale={locale}
            />
          }
        >
          <NavigationUseTracker />
          {/* Fail-closed: APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE=false → no heartbeat until owner YES */}
          <AppLivePresenceProducer />
          {suspendedNotice ? (
            <DynamicNavigationSuspendedBanner
              notice={suspendedNotice}
              renewLabel={t("customerApp.dynamicNavigation.renewSubscription")}
              billingLabel={t("customerApp.dynamicNavigation.billing")}
              supportLabel={t("customerApp.dynamicNavigation.support")}
            />
          ) : null}
          {showActivationBanner ? (
            <BusinessPackActivationInProgressBanner
              title={activationLabels.title}
              message={activationLabels.message}
              supportLabel={activationLabels.support}
            />
          ) : null}
          {showFreeLicense ? (
            <div className="mx-4 mb-4 rounded-xl border border-[var(--aipify-border)] bg-white px-4 py-3 text-sm text-[var(--aipify-text-primary)] sm:mx-6 lg:mx-8">
              <p className="font-medium">{t("shell.personalWorkspace.freeLicenseActive")}</p>
              {(freeLicenseStatus?.domainCount ?? 0) === 0 ? (
                <p className="mt-1 text-[var(--aipify-text-secondary)]">
                  {t("shell.personalWorkspace.websiteNotConnected")}
                </p>
              ) : null}
            </div>
          ) : null}
          {children}
        </DashboardShell>
      </DashboardProfileProvider>
      )}
      </TwoFactorSessionGate>
    </CustomerPortalGuard>
    </AnalyticsConsentProvider>
  );
}
