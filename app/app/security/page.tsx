import Link from "next/link";
import { SecurityComplianceDashboardPanel } from "@/components/app/security-compliance";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { lookupDictionaryString } from "@/lib/i18n/lookup-dictionary-string";
import { createTranslator } from "@/lib/i18n/translate";

export default async function SecurityPage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "securityCompliance");
  const t = createTranslator(dict);
  const p = "customerApp.securityCompliance";
  const settingsLabel =
    lookupDictionaryString(dict, "customerApp.securityHub.breadcrumbSettings") ??
    t(`${p}.backToSettings`);

  return (
    <div className={`${AppLayoutClasses.page} space-y-6`}>
      <div>
        <p className="text-sm font-medium text-aipify-text-secondary">
          <Link href="/app/settings" className="hover:text-violet-700">
            {settingsLabel}
          </Link>
          <span className="mx-1.5">/</span>
          <span>{t(`${p}.title`)}</span>
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-aipify-text">{t(`${p}.title`)}</h1>
        <p className="mt-2 text-aipify-text-secondary">{t(`${p}.subtitle`)}</p>
      </div>
      <SecurityComplianceDashboardPanel
        labels={{
          loading: t(`${p}.loading`),
          emergencyStopActive: t(`${p}.emergencyStopActive`),
          openIncidents: t(`${p}.openIncidents`),
          criticalIncidents: t(`${p}.criticalIncidents`),
          secretsExpiring: t(`${p}.secretsExpiring`),
          incidents: t(`${p}.incidents`),
          secrets: t(`${p}.secrets`),
          policies: t(`${p}.policies`),
          compliance: t(`${p}.compliance`),
          dataGovernance: t(`${p}.dataGovernance`),
          recentDecisions: t(`${p}.recentDecisions`),
          noDecisions: t(`${p}.noDecisions`),
          principle: t(`${p}.principle`),
          emptyTitle: t(`${p}.emptyTitle`),
          emptyBody: t(`${p}.emptyBody`),
          loadError: t(`${p}.loadError`),
          retry: t(`${p}.retry`),
          backToSettings: t(`${p}.backToSettings`),
          accessDeniedTitle: t(`${p}.accessDeniedTitle`),
          accessDeniedBody: t(`${p}.accessDeniedBody`),
          loadErrorTitle: t(`${p}.loadErrorTitle`),
          loadErrorBody: t(`${p}.loadErrorBody`),
          openSecurityOverview: t(`${p}.openSecurityOverview`),
        }}
      />
    </div>
  );
}
