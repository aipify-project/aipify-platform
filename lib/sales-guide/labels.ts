import type { SalesGuideCategoryId } from "./catalog";
import { SALES_GUIDE_ACTION_HREFS, SALES_GUIDE_CATEGORY_IDS } from "./catalog";
import type { SellerSalesGuideLabels } from "@/components/app/sales-partner-commercial/SellerSalesGuide";

const PREFIX = "customerApp.salesPartnerCommercial.approvedSeller.salesGuide";

export function buildSalesGuideLabels(t: (key: string) => string): SellerSalesGuideLabels {
  const categories = {} as SellerSalesGuideLabels["categories"];
  for (const id of SALES_GUIDE_CATEGORY_IDS) {
    categories[id] = {
      title: t(`${PREFIX}.categories.${id}.title`),
      body: t(`${PREFIX}.categories.${id}.body`),
    };
  }
  const actions = {} as SellerSalesGuideLabels["actions"];
  for (const id of Object.keys(SALES_GUIDE_ACTION_HREFS) as Array<keyof typeof SALES_GUIDE_ACTION_HREFS>) {
    actions[id] = t(`${PREFIX}.actions.${id}`);
  }
  return {
    searchLabel: t(`${PREFIX}.searchLabel`),
    searchPlaceholder: t(`${PREFIX}.searchPlaceholder`),
    startTitle: t(`${PREFIX}.startTitle`),
    startBody: t(`${PREFIX}.startBody`),
    categoriesTitle: t(`${PREFIX}.categoriesTitle`),
    articleCount: t(`${PREFIX}.articleCount`),
    faqTitle: t(`${PREFIX}.faqTitle`),
    back: t(`${PREFIX}.back`),
    noResults: t(`${PREFIX}.noResults`),
    intro: t(`${PREFIX}.intro`),
    steps: t(`${PREFIX}.steps`),
    example: t(`${PREFIX}.example`),
    questions: t(`${PREFIX}.questions`),
    mistakes: t(`${PREFIX}.mistakes`),
    next: t(`${PREFIX}.next`),
    related: t(`${PREFIX}.related`),
    openAction: t(`${PREFIX}.openAction`),
    filterAll: t(`${PREFIX}.filterAll`),
    productFilter: t(`${PREFIX}.productFilter`),
    shortcutsTitle: t(`${PREFIX}.shortcutsTitle`),
    materials: t(`${PREFIX}.materials`),
    email: t(`${PREFIX}.email`),
    campaigns: t(`${PREFIX}.campaigns`),
    products: t(`${PREFIX}.products`),
    academy: t(`${PREFIX}.academy`),
    illustrationNote: t(`${PREFIX}.illustrationNote`),
    learningNote: t(`${PREFIX}.learningNote`),
    processTitle: t(`${PREFIX}.processTitle`),
    suggestionsTitle: t(`${PREFIX}.suggestionsTitle`),
    suggestionFind: t(`${PREFIX}.suggestionFind`),
    suggestionPresent: t(`${PREFIX}.suggestionPresent`),
    suggestionPractice: t(`${PREFIX}.suggestionPractice`),
    suggestionQuestions: t(`${PREFIX}.suggestionQuestions`),
    suggestionPrice: t(`${PREFIX}.suggestionPrice`),
    suggestionPlan: t(`${PREFIX}.suggestionPlan`),
    categories,
    actions,
    productsFilter: {
      all: t(`${PREFIX}.productsFilter.all`),
      kompis_web: t(`${PREFIX}.productsFilter.kompis_web`),
      kompis_bedrift: t(`${PREFIX}.productsFilter.kompis_bedrift`),
      sales_partner: t(`${PREFIX}.productsFilter.sales_partner`),
    },
    process: [
      t(`${PREFIX}.process.find`),
      t(`${PREFIX}.process.contact`),
      t(`${PREFIX}.process.listen`),
      t(`${PREFIX}.process.show`),
      t(`${PREFIX}.process.share`),
      t(`${PREFIX}.process.follow`),
    ],
  };
}

export type { SalesGuideCategoryId };
