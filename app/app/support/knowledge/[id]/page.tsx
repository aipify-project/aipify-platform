import { AppKnowledgeArticlePanel } from "@/components/app/support/AppKnowledgeArticlePanel";
import { renderAppPortalKnowledgePage } from "@/lib/app-portal/render-pages";
import { getCustomerAppDictionaryForSplits, getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { getMarketingContext } from "@/lib/marketing/get-marketing-context";
import {
  getPublicKnowledgeArticle,
  getPublicKnowledgeFaqs,
  getPublicKnowledgeHubLabels,
} from "@/lib/marketing/knowledge/load";

export default async function SupportKnowledgeArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const locale = await getLocale();
  const { marketing } = await getMarketingContext();
  const marketingArticle = getPublicKnowledgeArticle(marketing, id);
  if (marketingArticle) {
    const dict = {
      ...(await getCustomerAppDictionaryForSplits(locale, ["portalStructure"])),
      ...(await getDictionary(locale, ["pwa"])),
    };
    const t = createTranslator(dict);
    const hubLabels = getPublicKnowledgeHubLabels(marketing);
    return (
      <AppKnowledgeArticlePanel
        article={marketingArticle}
        faqs={getPublicKnowledgeFaqs(marketing, id)}
        backHref="/app/support/knowledge"
        labels={{
          back: t("customerApp.portalStructure.knowledge.back"),
          introductionLabel: hubLabels.introductionLabel,
          keyTakeawaysTitle: hubLabels.keyTakeawaysTitle,
          examplesTitle: hubLabels.examplesTitle,
          faqTitle: hubLabels.faqTitle,
          readingTimeLabel: hubLabels.readingTimeLabel,
          publishedLabel: hubLabels.publishedLabel,
        }}
      />
    );
  }
  return renderAppPortalKnowledgePage(id);
}
