import Link from "next/link";
import { AppHubShell } from "@/components/app/hubs/AppHubShell";
import { KompisDesignStudioPanel } from "@/components/app/website-kompis/KompisDesignStudioPanel";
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
import { loadAppSoftwareCatalog } from "@/lib/product-catalog/load-app-software-catalog";
import { createClient } from "@/lib/supabase/server";
import {
  projectAppearanceForAppPreview,
  readWebsiteKompisAppearanceSettings,
  resolveWebsiteKompisAppearanceWriterGate,
} from "@/lib/website-kompis-appearance";

/**
 * Design Studio — premium themes for Kompis Web (+ Bedrift via same Design Pack).
 * Feature owner: CUSTOMER APP. Reuses Appearance writer. No parallel SoR. No price hardcode.
 */
export default async function KompisDesignStudioPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppPageDictionary(locale, {
    splits: ["portalStructure"],
    namespaces: ["branding"],
  });
  const t = createTranslator(dict);
  const common = hubCommon(t);
  const ctx = await resolveHubWorkspaceContext();
  const gate = resolveWebsiteKompisAppearanceWriterGate();

  let appearanceRead = await readWebsiteKompisAppearanceSettings();
  if (gate.writerLive) {
    const supabase = await createClient();
    appearanceRead = await readWebsiteKompisAppearanceSettings(supabase);
  }
  const preview = projectAppearanceForAppPreview(
    appearanceRead.kind === "available" ? appearanceRead.settings : null,
  );

  // Entitlement from confirmed catalog keys only — never invent active license.
  // Agent 1 must surface design_pack in entitlement reads before premium unlocks.
  const catalogLocale =
    locale === "no" || locale === "sv" || locale === "da" || locale === "pl" || locale === "uk" || locale === "es"
      ? locale
      : "en";
  let activeProductKeys: string[] | null = null;
  try {
    const catalog = await loadAppSoftwareCatalog(catalogLocale);
    activeProductKeys = [...catalog.activeProductKeys];
  } catch {
    activeProductKeys = null;
  }
  const entitlement = resolveDesignPackEntitlement({ activeProductKeys });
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
        <p
          className="rounded-xl border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-4 py-3 text-sm text-[var(--app-text-muted)]"
          role="note"
        >
          {hubT(t, "web.designStudioHonestNote")}
        </p>

        <KompisDesignStudioPanel
          entitled={entitled}
          purchaseCtaAllowed={DESIGN_PACK_PRODUCT.purchaseCtaAllowed}
          writerLive={gate.writerLive && appearanceRead.kind === "available"}
          initialWelcome={preview.welcomeMessage}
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
            learnMore: hubT(t, "web.designStudioLearnMore"),
            purchaseBlocked: hubT(t, "web.designStudioPurchaseBlocked"),
            entitlementRequired: hubT(t, "web.designStudioEntitlementRequired"),
            previewTitle: hubT(t, "web.designStudioPreviewTitle"),
            productOfAipify: t("branding.productOfAipify"),
            themeLabels,
          }}
        />

        <p className="text-sm text-[var(--app-text-muted)]">
          <Link
            href={FOUNDATION_NAV_BINDINGS.kompisWebAppearance}
            className="rounded font-medium text-[var(--app-primary)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            {t("customerApp.portalStructure.nav.kompisWebAppearance")}
          </Link>
        </p>
      </div>
    </AppHubShell>
  );
}
