import Link from "next/link";
import PlatformActionsListPanel from "@/components/platform/PlatformActionsListPanel";
import { PlatformDriftHubShell } from "@/components/platform/drift/PlatformDriftHubShell";
import { DRIFT_OPERATIONS_HUB_ID } from "@/lib/platform/drift-hub";
import { buildActionListPanelLabels } from "@/lib/platform/action-page-labels";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

/**
 * Operations Center — Action Center tab.
 * Uses existing action engine RPCs; approval ≠ automatic execution.
 */
export default async function PlatformOperationsActionsPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);
  const pendingLabels = buildActionListPanelLabels(t, "pending");

  return (
    <PlatformDriftHubShell hub={DRIFT_OPERATIONS_HUB_ID}>
      <div className="space-y-4">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold text-[color:var(--aipify-text)]">
            {t("platform.driftHub.actionCenter.title")}
          </h1>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {t("platform.driftHub.actionCenter.subtitle")}
          </p>
          <p className="text-xs text-[color:var(--aipify-text-muted)]">
            {t("platform.driftHub.actionCenter.approvalNote")}
          </p>
          <div className="flex flex-wrap gap-3 pt-2 text-sm">
            <Link
              href="/platform/actions/pending"
              className="font-medium text-[#7C3AED] underline-offset-2 hover:underline"
            >
              {t("platform.driftHub.actionCenter.linkPending")}
            </Link>
            <Link
              href="/platform/actions/approved"
              className="font-medium text-[#7C3AED] underline-offset-2 hover:underline"
            >
              {t("platform.driftHub.actionCenter.linkApproved")}
            </Link>
            <Link
              href="/platform/actions/failed"
              className="font-medium text-[#7C3AED] underline-offset-2 hover:underline"
            >
              {t("platform.driftHub.actionCenter.linkFollowUp")}
            </Link>
            <Link
              href="/platform/actions/templates"
              className="font-medium text-[#7C3AED] underline-offset-2 hover:underline"
            >
              {t("platform.driftHub.actionCenter.linkTemplates")}
            </Link>
            <Link
              href="/platform/actions/policies"
              className="font-medium text-[#7C3AED] underline-offset-2 hover:underline"
            >
              {t("platform.driftHub.actionCenter.linkPolicies")}
            </Link>
          </div>
        </header>

        <PlatformActionsListPanel
          locale={locale}
          statusFilter="pending"
          showDashboard
          showActions
          hideHeader
          labels={{
            ...pendingLabels,
            title: t("platform.driftHub.actionCenter.title"),
            subtitle: t("platform.driftHub.actionCenter.subtitle"),
          }}
        />
      </div>
    </PlatformDriftHubShell>
  );
}
