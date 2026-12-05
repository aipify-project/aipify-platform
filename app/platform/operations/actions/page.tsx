import { Suspense } from "react";
import OperationsActionCenterPanel from "@/components/platform/OperationsActionCenterPanel";
import { PlatformDriftHubShell } from "@/components/platform/drift/PlatformDriftHubShell";
import { DRIFT_OPERATIONS_HUB_ID } from "@/lib/platform/drift-hub";
import { buildActionCardLabels } from "@/lib/platform/action-labels";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

/**
 * Operations Center — Action Center tab.
 * Canonical subviews: pending / approved / follow-up. Approval ≠ execution.
 */
export default async function PlatformOperationsActionsPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);
  const card = buildActionCardLabels(t);

  return (
    <PlatformDriftHubShell hub={DRIFT_OPERATIONS_HUB_ID}>
      <Suspense
        fallback={
          <p className="text-sm text-[color:var(--aipify-text-muted)]">
            {t("platform.actions.loading")}
          </p>
        }
      >
        <OperationsActionCenterPanel
          locale={locale}
          showActions={false}
          labels={{
            title: t("platform.driftHub.actionCenter.title"),
            subtitle: t("platform.driftHub.actionCenter.subtitle"),
            approvalNote: t("platform.driftHub.actionCenter.approvalNote"),
            loading: t("platform.actions.loading"),
            empty: t("platform.driftHub.actionCenter.empty"),
            loadError: t("platform.driftHub.auditLogs.loadError"),
            searchPlaceholder: t("platform.driftHub.actionCenter.search"),
            viewPending: t("platform.driftHub.actionCenter.linkPending"),
            viewApproved: t("platform.driftHub.actionCenter.linkApproved"),
            viewFollowUp: t("platform.driftHub.actionCenter.linkFollowUp"),
            metricPending: t("platform.actions.metrics.pending"),
            metricApproved: t("platform.actions.metrics.approved"),
            metricFollowUp: t("platform.actions.metrics.failed"),
            metricExecuted: t("platform.actions.metrics.executed"),
            linkAudit: t("platform.driftHub.tabs.auditLogs"),
            linkTemplates: t("platform.driftHub.actionCenter.linkTemplates"),
            linkPolicies: t("platform.driftHub.actionCenter.linkPolicies"),
            configNote: t("platform.driftHub.actionCenter.configNote"),
            card,
          }}
        />
      </Suspense>
    </PlatformDriftHubShell>
  );
}
