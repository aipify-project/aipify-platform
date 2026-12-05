/**
 * Knowledge Center language filters — driven by customer-active locale registry.
 * Native names uppercase for filter chips; flags from public locale assets.
 * Counts use actual variant locale only — never pending localization shells.
 */

import {
  getCustomerActiveLocaleDefinitions,
  type CustomerActiveLocaleDefinition,
} from "@/lib/i18n/customer-active-locale-registry";
import { listAuthoritativeEnabledLocalesForFaq } from "@/lib/platform-kompis/locale-contract";
import type { KnowledgeArticle } from "../types";
import { resolveArticleVariantLocale } from "./article-locale";

export type KnowledgeLocaleFilterOption = {
  locale: string;
  nativeNameUpper: string;
  flagEmoji: string;
  flagSrc: string;
  count: number;
};

export function listKnowledgeAdminLocaleDefinitions(): CustomerActiveLocaleDefinition[] {
  const enabled = new Set(listAuthoritativeEnabledLocalesForFaq());
  return getCustomerActiveLocaleDefinitions().filter((row) => enabled.has(row.locale));
}

export function buildKnowledgeLocaleFilterOptions(
  articles: readonly KnowledgeArticle[],
): KnowledgeLocaleFilterOption[] {
  const defs = listKnowledgeAdminLocaleDefinitions();
  const counts = new Map<string, number>();
  for (const article of articles) {
    const locale = resolveArticleVariantLocale(article);
    if (!locale) continue;
    counts.set(locale, (counts.get(locale) ?? 0) + 1);
  }
  return defs.map((def) => ({
    locale: def.locale,
    nativeNameUpper: def.nativeLabel.toLocaleUpperCase(def.locale),
    flagEmoji: def.flagEmoji,
    flagSrc: def.flagSrc,
    count: counts.get(def.locale) ?? 0,
  }));
}
