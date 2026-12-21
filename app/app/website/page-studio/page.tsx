import { AppHubShell } from "@/components/app/hubs/AppHubShell";
import { IntelligentPageStudioPanel } from "@/components/app/website/IntelligentPageStudioPanel";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppPageDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { hubCommon } from "@/lib/app-portal/hubs/hub-copy";
import {
  formatHubContextLine,
  resolveHubWorkspaceContext,
} from "@/lib/app-portal/hubs/resolve-workspace-context";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { loadAppSoftwareCatalog } from "@/lib/product-catalog/load-app-software-catalog";
import { buildWebsitePageStudioLabels } from "@/lib/website-page-studio/labels";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

type PageProps = {
  searchParams?: Promise<{ draftId?: string; pageId?: string }>;
};

/**
 * Intelligent Page Studio — Feature owner: CUSTOMER APP (A4).
 * Natural-language website build → persisted editable drafts via CMS contracts.
 * Design Studio (widget themes) remains a separate surface.
 */
export default async function WebsitePageStudioPage({ searchParams }: PageProps) {
  const locale = await getLocale();
  const dict = await getCustomerAppPageDictionary(locale, {
    splits: ["companion", "portalStructure", "core"],
    namespaces: ["branding"],
  });
  const t = createTranslator(dict);
  const labels = buildWebsitePageStudioLabels(t);
  const common = hubCommon(t);
  const ctx = await resolveHubWorkspaceContext();
  const params = (await searchParams) ?? {};
  const draftId = typeof params.draftId === "string" ? params.draftId : null;

  const catalogLocale =
    locale === "no" ||
    locale === "sv" ||
    locale === "da" ||
    locale === "pl" ||
    locale === "uk" ||
    locale === "es"
      ? locale
      : "en";

  let entitled = false;
  try {
    const catalog = await loadAppSoftwareCatalog(catalogLocale);
    entitled =
      catalog.activeProductKeys.has("kompis_web") ||
      catalog.activeProductKeys.has("website_kompis");
  } catch {
    entitled = false;
  }

  return wrapAssistantPageWithKompis(labels.title, (
    <AppHubShell
      breadcrumbLabel={common.breadcrumb}
      breadcrumb={[
        {
          label: t("customerApp.portalStructure.navGroups.kompisWeb"),
          href: FOUNDATION_NAV_BINDINGS.kompisWebDashboard,
        },
        { label: labels.title },
      ]}
      eyebrow={t("customerApp.portalStructure.navGroups.kompisWeb")}
      title={labels.title}
      description={labels.description}
      contextLabel={formatHubContextLine(common, ctx)}
      status={
        entitled
          ? { label: labels.statusDraft, tone: "emerald" }
          : { label: labels.entitlementRequired, tone: "amber" }
      }
    >
      <div className={AppLayoutClasses.pageWidth}>
        <IntelligentPageStudioPanel
          labels={labels}
          entitled={entitled}
          initialDraftId={draftId}
          defaultLocale={locale}
        />
      </div>
    </AppHubShell>
  ));
}
