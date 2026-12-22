import { EmployeeKnowledgeAdminPanel } from "@/components/app/settings/EmployeeKnowledgeAdminPanel";
import { AppHubShell } from "@/components/app/hubs/AppHubShell";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { hubCommon, hubT } from "@/lib/app-portal/hubs/hub-copy";
import {
  formatHubContextLine,
  resolveHubWorkspaceContext,
} from "@/lib/app-portal/hubs/resolve-workspace-context";
import {
  formatCountRead,
  loadBedriftOperationalSummary,
} from "@/lib/commercial-packages/load-bedrift-operational-summary";
import { buildEmployeeKnowledgeLabels } from "@/lib/employee-knowledge-engine";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

/**
 * Internal Bedrift knowledge hub.
 * Embeds Employee Knowledge Engine — distinct from Website Kompis public FAQ.
 */
export default async function KompisBedriftKnowledgePage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, [
    "portalStructure",
    "core",
    "support",
  ]);
  const t = createTranslator(dict);
  const common = hubCommon(t);
  const [ctx, summary] = await Promise.all([
    resolveHubWorkspaceContext(),
    loadBedriftOperationalSummary(),
  ]);
  const eke = buildEmployeeKnowledgeLabels(t);
  const unavailable = hubT(t, "bedrift.activityUnavailable");
  const countLine = [
    formatCountRead(summary.knowledgeItems, hubT(t, "bedrift.activityKnowledge"), unavailable),
    formatCountRead(summary.knowledgePending, hubT(t, "bedrift.activityPending"), unavailable),
    formatCountRead(summary.knowledgeGaps, hubT(t, "bedrift.activityGaps"), unavailable),
  ].join(" · ");

  return (
    <AppHubShell
      breadcrumbLabel={common.breadcrumb}
      breadcrumb={[
        { label: common.home, href: FOUNDATION_NAV_BINDINGS.appHome },
        {
          label: t("customerApp.portalStructure.navGroups.kompisBedrift"),
          href: FOUNDATION_NAV_BINDINGS.kompisBedriftDashboard,
        },
        { label: t("customerApp.portalStructure.nav.kompisBedriftFaq") },
      ]}
      eyebrow={t("customerApp.portalStructure.navGroups.kompisBedrift")}
      title={t("customerApp.portalStructure.nav.kompisBedriftFaq")}
      description={hubT(t, "bedrift.knowledgeDescription")}
      contextLabel={formatHubContextLine(common, ctx)}
      status={{
        label: hubT(t, "bedrift.knowledgeBoundaryStatus"),
        tone: "slate",
      }}
    >
      <p className="mb-4 text-sm text-[var(--app-text-muted)]">{countLine}</p>
      <p className="mb-6 text-sm text-aipify-text-secondary">
        {hubT(t, "bedrift.knowledgePublicSeparation")}
      </p>
      <EmployeeKnowledgeAdminPanel labels={eke} embedded />
    </AppHubShell>
  );
}
