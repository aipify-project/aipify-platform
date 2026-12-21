import { TrustDashboardPanel } from "@/components/app/trust-engine";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function TrustActionEnginePage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "trustEngine");
  const t = createTranslator(dict);
  const p = "customerApp.trustEngine";

  return wrapAssistantPageWithKompis(t(`${p}.title`), (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">{t(`${p}.title`)}</h1>
        <p className="mt-2 text-gray-600">{t(`${p}.subtitle`)}</p>
      </div>
      <TrustDashboardPanel
        labels={{
          loading: t(`${p}.loading`),
          trustScore: t(`${p}.trustScore`),
          coverage: t(`${p}.coverage`),
          viewRate: t(`${p}.viewRate`),
          overrideRate: t(`${p}.overrideRate`),
          escalations: t(`${p}.escalations`),
          recentExplanations: t(`${p}.recentExplanations`),
          recentFeedback: t(`${p}.recentFeedback`),
          confidenceCommunication: t(`${p}.confidenceCommunication`),
          safetyNote: t(`${p}.safetyNote`),
        }}
      />
    </div>
  ));
}
