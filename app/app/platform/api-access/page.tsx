import { renderAppPortalFoundationPage } from "@/lib/app-portal/render-pages";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function AppPlatformApiAccessPage() {
  const t = createTranslator(await getCustomerAppDictionaryForSplits(await getLocale(), ["portalStructure"]));
  return wrapAssistantPageWithKompis(
    t("customerApp.portalStructure.pages.apiAccess.title"),
    await renderAppPortalFoundationPage("apiAccess"),
  );
}
