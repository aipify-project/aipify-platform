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
  translationSource: string;
  translationUnknown: string;
  ownershipTitle: string;
  ownershipInternal: string;
  distributionTitle: string;
  distributionNone: string;
  distributionBlocked: string;
  categoryPersistenceNote: string;
  categoryPersistenceActive: string;
  categoryUnassigned: string;
  editorEmptySelection: string;
  unsavedChangesConfirm: string;
  categoryCountLabel: string;
  categoryLabels: Record<string, string>;
  articlesTitle: string;
  articlesSubtitle: string;
  fieldTitle: string;
  fieldBody: string;
  newArticle: string;
  searchArticles: string;
  allArticles: string;
  articleCountLabel: string;
  bulkSelectedCount: string;
  bulkSelectAllFiltered: string;
  bulkSelectPage: string;
  bulkClearSelection: string;
  bulkPreviewTitle: string;
  bulkPublish: string;
  bulkUnpublish: string;
  bulkArchive: string;
  bulkDelete: string;
  bulkDeleteDisabled: string;
  bulkRequiresConfirmation: string;
  bulkConfirmTitle: string;
  bulkConfirmAction: string;
  bulkCancel: string;
  bulkEligibleCount: string;
  bulkExcludedCount: string;
  bulkPublishedCount: string;
  bulkRetryFailed: string;
  bulkPartialResult: string;
  bulkActionFailed: string;
  actionKeysTitle: string;
  actionKeysSearch: string;
  actionKeysEmpty: string;
  actionKeysRemove: string;
  actionKeysUnavailable: string;
  actionKeysSelectedCount: string;
  actionKeysAudiencesRequired: string;
  actionKeysLanguageCenterNote: string;
  actionKeysLanguageCenterLink: string;
  actionKeyGroups: {
    platform: string;
    app: string;
    kompis_web: string;
    kompis_bedrift: string;
    sales_partner: string;
    growth_partners: string;
    public: string;
  };
  publishReadinessTitle: string;
  publishReady: string;
  publishActionFailed: string;
  classificationStatusLabel: string;
  classificationConfirmHint: string;
  classificationStatuses: {
    pending_classification: string;
    classified: string;
    not_applicable: string;
  };
  publishBlockers: {
    empty_audiences: string;
    classification_pending: string;
    missing_visibility_purpose: string;
    not_approved: string;
    missing_kompis_retrieval: string;
    merchant_program_scope_required: string;
  };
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
    translationSource: t(`${p}.translationSource`),
    translationUnknown: t(`${p}.translationUnknown`),
    ownershipTitle: t(`${p}.ownershipTitle`),
    ownershipInternal: t(`${p}.ownershipInternal`),
    distributionTitle: t(`${p}.distributionTitle`),
    distributionNone: t(`${p}.distributionNone`),
    distributionBlocked: t(`${p}.distributionBlocked`),
    categoryPersistenceNote: t(`${p}.categoryPersistenceNote`),
    categoryPersistenceActive: t(`${p}.categoryPersistenceActive`),
    categoryUnassigned: t(`${p}.categoryUnassigned`),
    editorEmptySelection: t(`${p}.editorEmptySelection`),
    unsavedChangesConfirm: t(`${p}.unsavedChangesConfirm`),
    categoryCountLabel: t(`${p}.categoryCountLabel`),
    categoryLabels: {
      general: t(`${p}.categoryLabels.general`),
      install: t(`${p}.categoryLabels.install`),
      wordpress: t(`${p}.categoryLabels.wordpress`),
      subscription: t(`${p}.categoryLabels.subscription`),
      plans: t(`${p}.categoryLabels.plans`),
      team: t(`${p}.categoryLabels.team`),
      roles: t(`${p}.categoryLabels.roles`),
      support: t(`${p}.categoryLabels.support`),
      tickets: t(`${p}.categoryLabels.tickets`),
      onboarding: t(`${p}.categoryLabels.onboarding`),
      "first-login": t(`${p}.categoryLabels.firstLogin`),
      academy: t(`${p}.categoryLabels.academy`),
      billing: t(`${p}.categoryLabels.billing`),
      security: t(`${p}.categoryLabels.security`),
      mfa: t(`${p}.categoryLabels.mfa`),
    },
    articlesTitle: t(`${p}.articlesTitle`),
    articlesSubtitle: t(`${p}.articlesSubtitle`),
    fieldTitle: t(`${p}.fieldTitle`),
    fieldBody: t(`${p}.fieldBody`),
    newArticle: t(`${p}.newArticle`),
    searchArticles: t(`${p}.searchArticles`),
    allArticles: t(`${p}.allArticles`),
    articleCountLabel: t(`${p}.articleCountLabel`),
    bulkSelectedCount: t(`${p}.bulkSelectedCount`),
    bulkSelectAllFiltered: t(`${p}.bulkSelectAllFiltered`),
    bulkSelectPage: t(`${p}.bulkSelectPage`),
    bulkClearSelection: t(`${p}.bulkClearSelection`),
    bulkPreviewTitle: t(`${p}.bulkPreviewTitle`),
    bulkPublish: t(`${p}.bulkPublish`),
    bulkUnpublish: t(`${p}.bulkUnpublish`),
    bulkArchive: t(`${p}.bulkArchive`),
    bulkDelete: t(`${p}.bulkDelete`),
    bulkDeleteDisabled: t(`${p}.bulkDeleteDisabled`),
    bulkRequiresConfirmation: t(`${p}.bulkRequiresConfirmation`),
    bulkConfirmTitle: t(`${p}.bulkConfirmTitle`),
    bulkConfirmAction: t(`${p}.bulkConfirmAction`),
    bulkCancel: t(`${p}.bulkCancel`),
    bulkEligibleCount: t(`${p}.bulkEligibleCount`),
    bulkExcludedCount: t(`${p}.bulkExcludedCount`),
    bulkPublishedCount: t(`${p}.bulkPublishedCount`),
    bulkRetryFailed: t(`${p}.bulkRetryFailed`),
    bulkPartialResult: t(`${p}.bulkPartialResult`),
    bulkActionFailed: t(`${p}.bulkActionFailed`),
    actionKeysTitle: t(`${p}.actionKeysTitle`),
    actionKeysSearch: t(`${p}.actionKeysSearch`),
    actionKeysEmpty: t(`${p}.actionKeysEmpty`),
    actionKeysRemove: t(`${p}.actionKeysRemove`),
    actionKeysUnavailable: t(`${p}.actionKeysUnavailable`),
    actionKeysSelectedCount: t(`${p}.actionKeysSelectedCount`),
    actionKeysAudiencesRequired: t(`${p}.actionKeysAudiencesRequired`),
    actionKeysLanguageCenterNote: t(`${p}.actionKeysLanguageCenterNote`),
    actionKeysLanguageCenterLink: t(`${p}.actionKeysLanguageCenterLink`),
    actionKeyGroups: {
      platform: t(`${p}.actionKeyGroups.platform`),
      app: t(`${p}.actionKeyGroups.app`),
      kompis_web: t(`${p}.actionKeyGroups.kompis_web`),
      kompis_bedrift: t(`${p}.actionKeyGroups.kompis_bedrift`),
      sales_partner: t(`${p}.actionKeyGroups.sales_partner`),
      growth_partners: t(`${p}.actionKeyGroups.growth_partners`),
      public: t(`${p}.actionKeyGroups.public`),
    },
    publishReadinessTitle: t(`${p}.publishReadinessTitle`),
    publishReady: t(`${p}.publishReady`),
    publishActionFailed: t(`${p}.publishActionFailed`),
    classificationStatusLabel: t(`${p}.classificationStatusLabel`),
    classificationConfirmHint: t(`${p}.classificationConfirmHint`),
    classificationStatuses: {
      pending_classification: t(`${p}.classificationStatuses.pending_classification`),
      classified: t(`${p}.classificationStatuses.classified`),
      not_applicable: t(`${p}.classificationStatuses.not_applicable`),
    },
    publishBlockers: {
      empty_audiences: t(`${p}.publishBlockers.empty_audiences`),
      classification_pending: t(`${p}.publishBlockers.classification_pending`),
      missing_visibility_purpose: t(`${p}.publishBlockers.missing_visibility_purpose`),
      not_approved: t(`${p}.publishBlockers.not_approved`),
      missing_kompis_retrieval: t(`${p}.publishBlockers.missing_kompis_retrieval`),
      merchant_program_scope_required: t(
        `${p}.publishBlockers.merchant_program_scope_required`,
      ),
    },
  };
}
