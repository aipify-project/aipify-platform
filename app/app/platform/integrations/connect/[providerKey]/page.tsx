import { renderAppPortalIntegrationSetupPage } from "@/lib/app-portal/render-pages";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

type PageProps = { params: Promise<{ providerKey: string }> };

/** APP customer route — connect external business platforms (not Platform Admin). */
export default async function AppPlatformIntegrationSetupPage({ params }: PageProps) {
  const { providerKey } = await params;
  const t = createTranslator(await getCustomerAppDictionaryForSplits(await getLocale(), ["portalStructure"]));
  return wrapAssistantPageWithKompis(
    t("customerApp.portalStructure.integrations.setup.title"),
    await renderAppPortalIntegrationSetupPage(providerKey),
  );
}
