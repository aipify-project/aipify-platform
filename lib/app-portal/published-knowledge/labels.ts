import type { Translator } from "@/lib/i18n/translate";
import type { AppKnowledgeLabels } from "./types";

const KNOWN_CATEGORIES = [
  "faq",
  "team",
  "guide",
  "billing",
  "general",
  "install",
  "support",
  "security",
  "onboarding",
  "subscription",
] as const;

export function buildAppKnowledgeLabels(t: Translator): AppKnowledgeLabels {
  const p = "customerApp.portalStructure.knowledge";
  const categoryLabels: Record<string, string> = {};
  for (const key of KNOWN_CATEGORIES) {
    categoryLabels[key] = t(`${p}.categories.${key}`);
  }
  return {
    title: t(`${p}.title`),
    subtitle: t(`${p}.subtitle`),
    searchPlaceholder: t(`${p}.searchPlaceholder`),
    search: t(`${p}.search`),
    categories: t(`${p}.categoriesHeading`),
    allCategories: t(`${p}.allCategories`),
    loading: t(`${p}.loading`),
    emptyTitle: t(`${p}.emptyTitle`),
    emptyBody: t(`${p}.emptyBody`),
    emptySearch: t(`${p}.emptySearch`),
    loadErrorTitle: t(`${p}.loadErrorTitle`),
    loadErrorBody: t(`${p}.loadErrorBody`),
    retry: t(`${p}.retry`),
    missingTranslation: t(`${p}.missingTranslation`),
    originalMarked: t(`${p}.originalMarked`),
    footer: t(`${p}.footer`),
    askCompanion: t(`${p}.askCompanion`),
    contactSupport: t(`${p}.contactSupport`),
    back: t(`${p}.back`),
    missingArticle: t(`${p}.missingArticle`),
    categoryUnknown: t(`${p}.categoryUnknown`),
    loadMore: t(`${p}.loadMore`),
    loadErrorPermission: t(`${p}.loadErrorPermission`),
    openArticle: t(`${p}.openArticle`),
    languages: t("customerApp.businessPackLanguage.languages"),
    categoryLabels,
  };
}

export function labelForKnowledgeCategory(
  labels: AppKnowledgeLabels,
  key: string | null | undefined,
): string {
  if (!key) return labels.categoryUnknown;
  return labels.categoryLabels[key] || labels.categoryUnknown;
}
