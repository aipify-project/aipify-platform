import DashboardShell from "@/components/dashboard/DashboardShell";
import PlatformAuthGuard from "@/components/platform/PlatformAuthGuard";
import PlatformAccessGate from "@/components/platform/PlatformAccessGate";
import { PlatformProfileProvider } from "@/components/platform/PlatformProfileProvider";
import { PlatformSupportNavBadgeProvider } from "@/components/platform/support-center/PlatformSupportNavBadge";
import { PlatformSellerAlertsProvider } from "@/components/platform/sellers/PlatformSellerAlerts";
import { requirePlatformServerAccess } from "@/lib/auth/platform-server-access";
import {
  PLATFORM_MOBILE_NAV_IDS,
} from "@/lib/platform/nav-config";
import { buildPlatformNavConfig, buildPlatformNavGroupConfig } from "@/lib/platform/build-nav";
import { buildPlatformNavSearchIndex } from "@/lib/platform/nav-search";
import { buildCommandBarLabels, platformNavSources } from "@/lib/command-bar";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { buildPresenceLabels } from "@/lib/presence/labels";
import { buildPlatformTrafficStatusLabels } from "@/lib/platform-portal/traffic-status-labels";
import { buildPlatformKompisAssistantLabels } from "@/lib/platform-kompis/labels";
import { PlatformKompisAssistantMount } from "@/components/platform/platform-kompis/PlatformKompisAssistantMount";
import { createClient } from "@/lib/supabase/server";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";
import type { PlatformKompisWorkspace } from "@/lib/platform-kompis/scope";

/** Platform admin shell — skip build-time static prerender. */
export const dynamic = "force-dynamic";

export default async function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePlatformServerAccess("/platform");

  const locale = await getLocale();
  const dict = await getDictionary(locale, ["common", "auth", "platform", "branding", "presence", "commandBar"]);
  const t = createTranslator(dict);
  const navGroups = buildPlatformNavGroupConfig(t);
  const navConfig = buildPlatformNavConfig(t);
  const navSearchIndex = buildPlatformNavSearchIndex(navGroups, navConfig, t);
  const supabase = await createClient();
  const platformProfile = await getPlatformProfile(supabase);
  const kompisWorkspace: PlatformKompisWorkspace =
    platformProfile?.role === "platform_support" ? "support" : "platform";
  const platformKompisLabels = buildPlatformKompisAssistantLabels(t, locale, kompisWorkspace);

  return (
    <PlatformAuthGuard loadingLabel={t("common.loading")}>
      <PlatformAccessGate
        loadingLabel={t("common.loading")}
        twoFactorRequiredLabel={t("platform.portal.twoFactorRequired")}
      >
      <PlatformProfileProvider>
        <PlatformSellerAlertsProvider
          labels={{
            title: t("platform.sellers.alerts.title"),
            empty: t("platform.sellers.alerts.empty"),
            applications: t("platform.sellers.alerts.applications"),
            settlements: t("platform.sellers.alerts.settlements"),
            messages: t("platform.sellers.alerts.messages"),
            readBlocked: t("platform.sellers.alerts.readBlocked"),
            loading: t("platform.sellers.alerts.loading"),
            error: t("platform.sellers.alerts.error"),
            retry: t("platform.sellers.alerts.retry"),
            close: t("platform.sellers.alerts.close"),
            locale,
            dateEmpty: t("platform.sellers.live.dateEmpty"),
            dateInvalid: t("platform.sellers.live.dateInvalid"),
            unread: t("platform.sellers.alerts.unread"),
          }}
        >
        <PlatformSupportNavBadgeProvider
          labels={{ needsAttention: t("platform.supportCenter.navBadge.needsAttention") }}
        >
        <DashboardShell
          appName={t("common.appName")}
          planName={t("platform.sidebar.plan")}
          shellLabel=""
          searchPlaceholder={t("platform.search")}
          companySelectorLabel={t("platform.topbar.organization")}
          notificationsLabel={t("platform.topbar.notifications")}
          profileFallbackName={t("platform.topbar.profileFallback")}
          companyFallbackName={t("platform.topbar.organizationFallback")}
          signOutLabel={t("auth.logout.signOut")}
          companyNameOverride={t("platform.sidebar.organization")}
          roleLabels={{
            super_admin: t("platform.roles.super_admin"),
            platform_support: t("platform.roles.platform_support"),
            platform_admin: t("platform.roles.platform_admin"),
          }}
          navConfig={navConfig}
          navGroups={navGroups}
          navSearchIndex={navSearchIndex}
          navSearchNoResultsLabel={t("platform.navSearch.noResults")}
          navSearchHint={t("platform.navSearch.hint")}
          navSearchResultsLabel={t("platform.navSearch.results")}
          navigationAriaLabel={t("platform.navSearch.navigationLabel")}
          shellVariant="platform"
          mobileNavIds={PLATFORM_MOBILE_NAV_IDS}
          platformBrandMark={{
            poweredBy: t("branding.poweredBy"),
            tooltipTitle: t("branding.platformTooltipTitle"),
            tooltipTagline: t("branding.platformTooltipTagline"),
            versionLabel: t("branding.platformVersion"),
            pulseLabel: t("branding.pulseLabel"),
          }}
          presenceLabels={buildPresenceLabels(t)}
          locale={locale}
          commandBar={{
            portal: "platform",
            labels: buildCommandBarLabels(t),
            navSources: platformNavSources(t),
          }}
          trafficStatusLabels={buildPlatformTrafficStatusLabels(t)}
          companionButton={
            <PlatformKompisAssistantMount
              labels={platformKompisLabels}
              workspace={kompisWorkspace}
              locale={locale}
              experience="platform_premium"
            />
          }
        >
          {children}
        </DashboardShell>
        </PlatformSupportNavBadgeProvider>
        </PlatformSellerAlertsProvider>
      </PlatformProfileProvider>
      </PlatformAccessGate>
    </PlatformAuthGuard>
  );
}
