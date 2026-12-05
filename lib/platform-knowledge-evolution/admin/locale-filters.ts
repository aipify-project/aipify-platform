/**
 * Knowledge Center language filters — driven by customer-active locale registry.
 * Native names uppercase for filter chips; flags from public locale assets.
 */

import {
  getCustomerActiveLocaleDefinitions,
  type CustomerActiveLocaleDefinition,
} from "@/lib/i18n/customer-active-locale-registry";
import { listAuthoritativeEnabledLocalesForFaq } from "@/lib/platform-kompis/locale-contract";
import type { KnowledgeArticle } from "../types";
import { parseKnowledgeIdentityFromSlug } from "./knowledge-identity";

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
    const fromSlug = parseKnowledgeIdentityFromSlug(article.slug);
    const locales = new Set<string>();
    if (fromSlug?.locale) locales.add(fromSlug.locale);
    for (const loc of article.localizations) locales.add(loc.locale);
    if (locales.size === 0) locales.add("und");
    for (const locale of locales) {
      counts.set(locale, (counts.get(locale) ?? 0) + 1);
    }
  }
  return defs.map((def) => ({
    locale: def.locale,
    nativeNameUpper: def.nativeLabel.toLocaleUpperCase(def.locale),
    flagEmoji: def.flagEmoji,
    flagSrc: def.flagSrc,
    count: counts.get(def.locale) ?? 0,
  }));
}
