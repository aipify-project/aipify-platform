import { BusinessDigitalTwinCenterPanel } from "@/components/app/business-digital-twin-center";
import { buildBusinessDigitalTwinCenterLabels } from "@/lib/business-digital-twin-center/labels";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function BusinessDigitalTwinCenterPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "businessDigitalTwinCenter");
  const t = createTranslator(dict);
  const labels = buildBusinessDigitalTwinCenterLabels(t);

  return wrapAssistantPageWithKompis(labels.title, (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">{labels.title}</h1>
        <p className="mt-2 text-gray-600">{labels.subtitle}</p>
      </div>
      <BusinessDigitalTwinCenterPanel labels={labels} />
    </div>
  ));
}
