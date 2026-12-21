import { AipifyVendorThirdPartyRelationshipEngineDashboardPanel } from "@/components/app/aipify-vendor-third-party-relationship-engine";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function AipifyVendorThirdPartyRelationshipEnginePage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "aipifyVendorThirdPartyRelationshipEngine");
  const t = createTranslator(dict);
  const p = "customerApp.aipifyVendorThirdPartyRelationshipEngine";

  return wrapAssistantPageWithKompis(t(`${p}.title`), (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">{t(`${p}.title`)}</h1>
        <p className="mt-2 text-gray-600">{t(`${p}.subtitle`)}</p>
      </div>
      <AipifyVendorThirdPartyRelationshipEngineDashboardPanel
        labels={{
          loading: t(`${p}.loading`),
          engineTitle: t(`${p}.engineTitle`),
          scoreLabel: t(`${p}.scoreLabel`),
          modeLabel: t(`${p}.modeLabel`),
          readinessLabel: t(`${p}.readinessLabel`),
          executiveReviews: t(`${p}.executiveReviews`),
          activeReflections: t(`${p}.activeReflections`),
          humanOversightRequired: t(`${p}.humanOversightRequired`),
          eraOpenerSummary: t(`${p}.eraOpenerSummary`),
          eraOpenerNote: t(`${p}.eraOpenerNote`),
          centerLabel: t(`${p}.centerLabel`),
          engineLabel: t(`${p}.engineLabel`),
          frameworkLabel: t(`${p}.frameworkLabel`),
          reviewsLabel: t(`${p}.reviewsLabel`),
          companionLabel: t(`${p}.companionLabel`),
          subEngineLabel: t(`${p}.subEngineLabel`),
          reflections: t(`${p}.reflections`),
          executiveReviewEntries: t(`${p}.executiveReviewEntries`),
          scaffoldNotes: t(`${p}.scaffoldNotes`),
          crossLinks: t(`${p}.crossLinks`),
          blueprintObjectives: t(`${p}.blueprintObjectives`),
          companionLimitations: t(`${p}.companionLimitations`),
          successCriteria: t(`${p}.successCriteria`),
          criterionMet: t(`${p}.criterionMet`),
          criterionPending: t(`${p}.criterionPending`),
        }}
      />
    </div>
  ));
}
