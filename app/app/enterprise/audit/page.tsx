import { EnterpriseAuditPanel } from "@/components/app/enterprise";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function EnterpriseAuditPage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "enterpriseDeployment");
  const t = createTranslator(dict);
  const p = "customerApp.enterpriseDeployment";

  return wrapAssistantPageWithKompis(t(`${p}.auditTitle`), (
    <EnterpriseAuditPanel
      labels={{
        title: t(`${p}.auditTitle`),
        subtitle: t(`${p}.auditSubtitle`),
        loading: t(`${p}.loading`),
        back: t(`${p}.back`),
        request: t(`${p}.requestExport`),
        noExports: t(`${p}.noExports`),
      }}
    />
  ));
}
