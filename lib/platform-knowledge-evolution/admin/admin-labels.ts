import type { Translator } from "@/lib/i18n/translate";
import type { PlatformKnowledgeFaqAdminLabels } from "@/lib/platform-kompis/faq-admin-labels";
import { buildPlatformKnowledgeFaqAdminLabels } from "@/lib/platform-kompis/faq-admin-labels";

export type PlatformKnowledgeAdminExtraLabels = {
  languagesTitle: string;
  languageAll: string;
  filtersTitle: string;
  filterProduct: string;
  filterPanel: string;
  filterAudience: string;
  filterStatus: string;
  filterAll: string;
  categoryCreate: string;
  categoryRename: string;
  categoryArchive: string;
  categoryKeyPlaceholder: string;
  categoryLabelPlaceholder: string;
  subcategoryTitle: string;
  identityLabel: string;
  translationComplete: string;
  translationPartial: string;
  translationMissing: string;
  translationOutdated: string;
  ownershipTitle: string;
  ownershipInternal: string;
  distributionTitle: string;
  distributionNone: string;
  distributionBlocked: string;
  categoryPersistenceNote: string;
  articlesTitle: string;
  articlesSubtitle: string;
  fieldTitle: string;
  fieldBody: string;
};

export type PlatformKnowledgeAdminLabels = PlatformKnowledgeFaqAdminLabels &
  PlatformKnowledgeAdminExtraLabels;

export function buildPlatformKnowledgeAdminLabels(t: Translator): PlatformKnowledgeAdminLabels {
  const base = buildPlatformKnowledgeFaqAdminLabels(t);
  const p = "platform.knowledge.faqAdmin";
  return {
    ...base,
    languagesTitle: t(`${p}.languagesTitle`),
    languageAll: t(`${p}.languageAll`),
    filtersTitle: t(`${p}.filtersTitle`),
    filterProduct: t(`${p}.filterProduct`),
    filterPanel: t(`${p}.filterPanel`),
    filterAudience: t(`${p}.filterAudience`),
    filterStatus: t(`${p}.filterStatus`),
    filterAll: t(`${p}.filterAll`),
    categoryCreate: t(`${p}.categoryCreate`),
    categoryRename: t(`${p}.categoryRename`),
    categoryArchive: t(`${p}.categoryArchive`),
    categoryKeyPlaceholder: t(`${p}.categoryKeyPlaceholder`),
    categoryLabelPlaceholder: t(`${p}.categoryLabelPlaceholder`),
    subcategoryTitle: t(`${p}.subcategoryTitle`),
    identityLabel: t(`${p}.identityLabel`),
    translationComplete: t(`${p}.translationComplete`),
    translationPartial: t(`${p}.translationPartial`),
    translationMissing: t(`${p}.translationMissing`),
    translationOutdated: t(`${p}.translationOutdated`),
    ownershipTitle: t(`${p}.ownershipTitle`),
    ownershipInternal: t(`${p}.ownershipInternal`),
    distributionTitle: t(`${p}.distributionTitle`),
    distributionNone: t(`${p}.distributionNone`),
    distributionBlocked: t(`${p}.distributionBlocked`),
    categoryPersistenceNote: t(`${p}.categoryPersistenceNote`),
    articlesTitle: t(`${p}.articlesTitle`),
    articlesSubtitle: t(`${p}.articlesSubtitle`),
    fieldTitle: t(`${p}.fieldTitle`),
    fieldBody: t(`${p}.fieldBody`),
  };
}
