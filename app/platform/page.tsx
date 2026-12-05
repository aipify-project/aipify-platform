import { PlatformPortalDashboardPanel } from "@/components/platform/platform-portal";
import { PlatformLayoutClasses } from "@/lib/design";
import { buildPlatformNavGroupConfig } from "@/lib/platform/build-nav";
import { buildPlatformPortalLabels } from "@/lib/platform-portal";
import { canRenderPlatformSuperAdminInsight } from "@/lib/super-portal/dashboard-access";
import { buildPlatformSuperAdminInsightLabels } from "@/lib/super-portal/platform-insight-labels";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

type PlatformPortalPageProps = {
  searchParams?: Promise<{ tab?: string; period?: string }> | { tab?: string; period?: string };
};

export default async function PlatformPortalPage({ searchParams }: PlatformPortalPageProps) {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);
  const labels = buildPlatformPortalLabels(t);
  const navGroups = buildPlatformNavGroupConfig(t);
  const showSuperAdminInsight = await canRenderPlatformSuperAdminInsight();
  const superAdminInsightLabels = showSuperAdminInsight
    ? buildPlatformSuperAdminInsightLabels(t)
    : null;
  const resolvedSearch = searchParams ? await Promise.resolve(searchParams) : {};

  return (
    <div className={PlatformLayoutClasses.page}>
      <PlatformPortalDashboardPanel
        labels={labels.dashboard}
        hubLabels={labels.dashboardHub}
        navGroups={navGroups}
        locale={locale}
        superAdminInsightLabels={superAdminInsightLabels}
        initialTab={typeof resolvedSearch.tab === "string" ? resolvedSearch.tab : null}
        initialPeriod={typeof resolvedSearch.period === "string" ? resolvedSearch.period : null}
      />
    </div>
  );
}
