import type { Translator } from "@/lib/i18n/translate";

export type PlatformKnowledgeFaqAdminLabels = {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  categoriesTitle: string;
  categoryAll: string;
  categoryGeneral: string;
  questionListTitle: string;
  editorTitle: string;
  fieldQuestion: string;
  fieldAnswer: string;
  fieldLanguage: string;
  previewTitle: string;
  recipientsPreview: string;
  recipientsEmpty: string;
  createNew: string;
  saveDraft: string;
  submitReview: string;
  approve: string;
  publish: string;
  archive: string;
  emptyList: string;
  loading: string;
  errorTitle: string;
  timedOut: string;
  retry: string;
  noDefaultAll: string;
  visibilityFaq: string;
  visibilityKompis: string;
};

export function buildPlatformKnowledgeFaqAdminLabels(
  t: Translator,
): PlatformKnowledgeFaqAdminLabels {
  const p = "platform.knowledge.faqAdmin";
  return {
    title: t(`${p}.title`),
    subtitle: t(`${p}.subtitle`),
    searchPlaceholder: t(`${p}.searchPlaceholder`),
    categoriesTitle: t(`${p}.categoriesTitle`),
    categoryAll: t(`${p}.categoryAll`),
    categoryGeneral: t(`${p}.categoryGeneral`),
    questionListTitle: t(`${p}.questionListTitle`),
    editorTitle: t(`${p}.editorTitle`),
    fieldQuestion: t(`${p}.fieldQuestion`),
    fieldAnswer: t(`${p}.fieldAnswer`),
    fieldLanguage: t(`${p}.fieldLanguage`),
    previewTitle: t(`${p}.previewTitle`),
    recipientsPreview: t(`${p}.recipientsPreview`),
    recipientsEmpty: t(`${p}.recipientsEmpty`),
    createNew: t(`${p}.createNew`),
    saveDraft: t(`${p}.saveDraft`),
    submitReview: t(`${p}.submitReview`),
    approve: t(`${p}.approve`),
    publish: t(`${p}.publish`),
    archive: t(`${p}.archive`),
    emptyList: t(`${p}.emptyList`),
    loading: t(`${p}.loading`),
    errorTitle: t(`${p}.errorTitle`),
    timedOut: t(`${p}.timedOut`),
    retry: t(`${p}.retry`),
    noDefaultAll: t(`${p}.noDefaultAll`),
    visibilityFaq: t(`${p}.visibilityFaq`),
    visibilityKompis: t(`${p}.visibilityKompis`),
  };
}
