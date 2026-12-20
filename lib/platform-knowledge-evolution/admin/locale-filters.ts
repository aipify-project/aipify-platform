/**
 * Knowledge Center language filters — Global Language Center registry.
 * Native names uppercase for filter chips; flags from registry metadata.
 * Counts use actual variant locale only — never pending localization shells.
 */

import type { KnowledgeArticle } from "../types";
import { resolveArticleVariantLocale } from "./article-locale";
import { listKnowledgeActiveLocales } from "./knowledge-locale-registry";

export type KnowledgeLocaleFilterOption = {
  locale: string;
  nativeNameUpper: string;
  flagEmoji: string;
  flagSrc: string;
  count: number;
  translationReadiness?: string;
};

export function listKnowledgeAdminLocaleDefinitions() {
  return listKnowledgeActiveLocales();
}

export function buildKnowledgeLocaleFilterOptions(
  articles: readonly KnowledgeArticle[],
): KnowledgeLocaleFilterOption[] {
  const counts = new Map<string, number>();
  for (const article of articles) {
    const locale = resolveArticleVariantLocale(article);
    if (!locale) continue;
    counts.set(locale, (counts.get(locale) ?? 0) + 1);
  }
  return localeOptionsFromCounts(Object.fromEntries(counts));
}

export function localeOptionsFromCounts(
  counts: Record<string, number>,
): KnowledgeLocaleFilterOption[] {
  const defs = listKnowledgeActiveLocales();
  return defs.map((def) => ({
    locale: def.id,
    nativeNameUpper: def.nativeNameUpper,
    flagEmoji: def.flagEmoji ?? "",
    flagSrc: def.flagSrc ?? "",
    count: counts[def.id] ?? 0,
    translationReadiness: def.translationReadiness,
  }));
}
