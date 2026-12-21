import { AppHubShell } from "@/components/app/hubs/AppHubShell";
import { WebsiteKompisAppearanceDesignSubnav } from "@/components/app/website-kompis/WebsiteKompisAppearanceDesignSubnav";
import { KompisDesignStudioPanel } from "@/components/app/website-kompis/KompisDesignStudioPanel";
import { WebsiteKompisSiteScopeNav } from "@/components/app/website-kompis/WebsiteKompisSiteScopeNav";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { hubCommon, hubT } from "@/lib/app-portal/hubs/hub-copy";
import {
  formatHubContextLine,
  resolveHubWorkspaceContext,
} from "@/lib/app-portal/hubs/resolve-workspace-context";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppPageDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import {
  DESIGN_PACK_PRODUCT,
  DESIGN_STUDIO_THEME_IDS,
  resolveDesignPackEntitlement,
  type DesignStudioThemeId,
} from "@/lib/kompis-design-pack";
import { resolveProductCatalogLocale } from "@/lib/product-catalog/catalog-locale";
import { loadAppSoftwareCatalog } from "@/lib/product-catalog/load-app-software-catalog";
import { createClient } from "@/lib/supabase/server";
import {
  projectAppearanceForAppPreview,
  readWebsiteKompisAppearanceSettings,
  resolveWebsiteKompisAppearanceWriterGate,
} from "@/lib/website-kompis-appearance";
import { resolveWebsiteKompisSiteContextForRequest } from "@/lib/website-kompis-site-context";

type PageProps = {
  searchParams?: Promise<{ site?: string; installId?: string }>;
};

/**
 * Design Studio — premium themes for Kompis Web (+ Bedrift via same Design Pack).
 * Feature owner: CUSTOMER APP. Reuses Appearance writer. No parallel SoR. No price hardcode.
 */
export default async function KompisDesignStudioPage({ searchParams }: PageProps) {
  const locale = await getLocale();
  const dict = await getCustomerAppPageDictionary(locale, {
    splits: ["portalStructure"],
    namespaces: ["branding"],
  });
  const t = createTranslator(dict);
  const common = hubCommon(t);
  const ctx = await resolveHubWorkspaceContext();
  const gate = resolveWebsiteKompisAppearanceWriterGate();
  const params = (await searchParams) ?? {};
  const requestedSite = typeof params.site === "string" ? params.site : params.installId;

  const supabase = await createClient();
  const siteContext = await resolveWebsiteKompisSiteContextForRequest(
    supabase,
    requestedSite ?? null,
  );

  let appearanceRead = await readWebsiteKompisAppearanceSettings();
  if (gate.writerLive) {
    appearanceRead = await readWebsiteKompisAppearanceSettings(supabase);
  }
  const preview = projectAppearanceForAppPreview(
    appearanceRead.kind === "available" ? appearanceRead.settings : null,
  );

  // Per-site Design Pack only — org product key alone never unlocks premium.
  // Agent 1 must project entitledInstallIds after verified payment.
  const catalogLocale = resolveProductCatalogLocale(locale);
  let activeProductKeys: string[] | null = null;
  let hasActiveKompisWeb: boolean | null = null;
  try {
    if (!catalogLocale) throw new Error("catalog_locale_unavailable");
    const catalog = await loadAppSoftwareCatalog(catalogLocale);
    activeProductKeys = [...catalog.activeProductKeys];
    hasActiveKompisWeb =
      activeProductKeys.includes("kompis_web") || activeProductKeys.includes("website_kompis");
  } catch {
    activeProductKeys = null;
    hasActiveKompisWeb = null;
  }
  const entitlement = resolveDesignPackEntitlement({
    activeProductKeys,
    // Until Agent 1 projects install-scoped DTO, premium stays locked (fail-closed).
    entitledInstallIds: null,
    selectedInstallId: siteContext.selectedInstallId,
    hasActiveKompisWeb,
  });
  const entitled = entitlement.active === true;

  const themeLabelKey: Record<DesignStudioThemeId, string> = {
    aipify_classic: "designThemeAipifyClassic",
    midnight_glass: "designThemeMidnightGlass",
    nordic_light: "designThemeNordicLight",
    executive: "designThemeExecutive",
    ocean_blue: "designThemeOceanBlue",
    emerald: "designThemeEmerald",
    warm_sunset: "designThemeWarmSunset",
    christmas: "designThemeChristmas",
    winter_frost: "designThemeWinterFrost",
    celebration: "designThemeCelebration",
  };
  const themeLabels = Object.fromEntries(
    DESIGN_STUDIO_THEME_IDS.map((id) => [id, hubT(t, `web.${themeLabelKey[id]}`)]),
  ) as Record<DesignStudioThemeId, string>;

  return (
    <AppHubShell
      breadcrumbLabel={common.breadcrumb}
      breadcrumb={[
        {
          label: t("customerApp.portalStructure.navGroups.kompisWeb"),
          href: FOUNDATION_NAV_BINDINGS.kompisWebDashboard,
        },
        {
          label: t("customerApp.portalStructure.nav.kompisWebAppearance"),
          href: FOUNDATION_NAV_BINDINGS.kompisWebAppearance,
        },
        { label: hubT(t, "web.designStudioTitle") },
      ]}
      eyebrow={t("customerApp.portalStructure.nav.kompisWebAppearance")}
      title={hubT(t, "web.designStudioTitle")}
      description={hubT(t, "web.designStudioDescription")}
      contextLabel={formatHubContextLine(common, ctx)}
      status={
        entitled
          ? { label: hubT(t, "web.designStudioEntitled"), tone: "emerald" }
          : { label: hubT(t, "web.designStudioLearnMoreStatus"), tone: "amber" }
      }
    >
      <div className={`${AppLayoutClasses.pageWidth} space-y-6`}>
        <WebsiteKompisAppearanceDesignSubnav
          active="designStudio"
          siteQuery={siteContext.selectedInstallId}
          labels={{
            appearance: t("customerApp.portalStructure.nav.kompisWebAppearance"),
            designStudio: hubT(t, "web.designStudioTitle"),
            ariaLabel: t("customerApp.portalStructure.nav.kompisWebSettings"),
          }}
        />
        {siteContext.sites.length > 0 ? (
          <WebsiteKompisSiteScopeNav
            label={t("customerApp.portalStructure.webHub.siteScopeLabel")}
            hint={t("customerApp.portalStructure.webHub.siteScopeHint")}
            basePath={FOUNDATION_NAV_BINDINGS.kompisWebDesignStudio}
            sites={siteContext.sites.map((site) => ({
              installId: site.installId,
              domain: site.domain,
            }))}
            selectedInstallId={siteContext.selectedInstallId}
            workspaceNote={
              siteContext.sites.length > 1
                ? t("customerApp.portalStructure.webHub.appearanceSiteWorkspaceNote")
                : null
            }
          />
        ) : null}

        <p
          className="rounded-xl border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-4 py-3 text-sm text-[var(--app-text-muted)]"
          role="note"
        >
          {hubT(t, "web.designStudioHonestNote")}
        </p>

        <KompisDesignStudioPanel
          entitled={entitled}
          purchaseCtaAllowed={DESIGN_PACK_PRODUCT.purchaseCtaAllowed}
          designPackHref={DESIGN_PACK_PRODUCT.learnMoreHref}
          writerLive={gate.writerLive && appearanceRead.kind === "available"}
          initialWelcome={preview.welcomeMessage}
          initialAccentToken={preview.accentToken}
          labels={{
            standardSection: hubT(t, "web.designStudioStandardSection"),
            premiumSection: hubT(t, "web.designStudioPremiumSection"),
            selected: hubT(t, "web.designStudioSelected"),
            locked: hubT(t, "web.designStudioLocked"),
            seasonalNote: hubT(t, "web.designStudioSeasonalNote"),
            applyTheme: hubT(t, "web.designStudioApply"),
            applying: hubT(t, "web.designStudioApplying"),
            applied: hubT(t, "web.designStudioApplied"),
            applyError: hubT(t, "web.designStudioApplyError"),
            learnMore: DESIGN_PACK_PRODUCT.purchaseCtaAllowed
              ? hubT(t, "web.designStudioBuyDesignPack")
              : hubT(t, "web.designStudioViewDesignPack"),
            purchaseBlocked: hubT(t, "web.designStudioPurchaseBlocked"),
            entitlementRequired: hubT(t, "web.designStudioEntitlementRequired"),
            previewTitle: hubT(t, "web.designStudioPreviewTitle"),
            productOfAipify: t("branding.productOfAipify"),
            widgetPreview: {
              productOfAipify: t("branding.productOfAipify"),
              welcomeFallback: hubT(t, "web.appearanceEditorWelcomePlaceholder"),
              sampleVisitorQuestion: hubT(t, "web.appearancePreviewSampleQuestion"),
              sampleReply: hubT(t, "web.appearancePreviewSampleReply"),
              previewNote: hubT(t, "web.appearancePreviewAppOnlyNote"),
            },
            themeLabels,
          }}
        />
      </div>
    </AppHubShell>
  );
}
