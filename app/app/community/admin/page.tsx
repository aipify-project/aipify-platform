import { CommunityAdminPanel } from "@/components/app/community-intelligence";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { wrapAssistantPageWithKompis } from "@/lib/app/assistant-page-kompis";

export default async function CommunityAdminPage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "communityIntelligence");
  const t = createTranslator(dict);
  const p = "customerApp.communityIntelligence";

  return wrapAssistantPageWithKompis(t(`${p}.adminTitle`), (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">{t(`${p}.adminTitle`)}</h1>
        <p className="mt-2 text-gray-600">{t(`${p}.adminSubtitle`)}</p>
      </div>
      <CommunityAdminPanel
        labels={{
          loading: t(`${p}.loading`),
          backToHub: t(`${p}.backToHub`),
          adminAccessRequired: t(`${p}.adminAccessRequired`),
          healthScore: t(`${p}.healthScore`),
          intelligenceScore: t(`${p}.intelligenceScore`),
          contributionScore: t(`${p}.contributionScore`),
          pendingReviews: t(`${p}.pendingReviews`),
          contributionQueue: t(`${p}.contributionQueue`),
          governanceQueue: t(`${p}.governanceQueue`),
          governanceFlags: t(`${p}.governanceFlags`),
          contributionTrends: t(`${p}.contributionTrends`),
          intelligenceTrends: t(`${p}.intelligenceTrends`),
          intelligenceCategories: t(`${p}.intelligenceCategories`),
          participationInsights: t(`${p}.participationInsights`),
          published: t(`${p}.published`),
          drafts: t(`${p}.drafts`),
          noPending: t(`${p}.noPending`),
          noQueue: t(`${p}.noQueue`),
          governanceFlag: t(`${p}.governanceFlag`),
          publish: t(`${p}.publish`),
          approvePublication: t(`${p}.approvePublication`),
          advanceReview: t(`${p}.advanceReview`),
          escalateGovernance: t(`${p}.escalateGovernance`),
          reject: t(`${p}.reject`),
        }}
      />
    </div>
  ));
}
