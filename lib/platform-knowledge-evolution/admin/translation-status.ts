import { listAuthoritativeEnabledLocalesForFaq } from "@/lib/platform-kompis/locale-contract";
import type { KnowledgeArticle } from "../types";
import { resolveArticleVariantLocale } from "./article-locale";
import {
  groupArticlesByKnowledgeIdentity,
  parseKnowledgeIdentityFromSlug,
} from "./knowledge-identity";

export type TranslationCompleteness = {
  externalId: string;
  presentLocales: string[];
  missingLocales: string[];
  outdatedLocales: string[];
  complete: boolean;
};

/**
 * Identity-level translation completeness.
 * Present = actual variant rows (slug/Core locale), not pending localization placeholders.
 * Outdated = only explicit review_needed translation_status (or source_hash mismatch when present).
 * Standalone source rows are not "outdated" merely because other locales are missing.
 */
export function evaluateTranslationCompleteness(
  articles: readonly KnowledgeArticle[],
  requiredLocales: readonly string[] = listAuthoritativeEnabledLocalesForFaq(),
): TranslationCompleteness[] {
  const groups = groupArticlesByKnowledgeIdentity(articles);
  return groups.map((group) => {
    const present = new Set<string>();
    const outdated: string[] = [];
    for (const article of group.items) {
      const locale = resolveArticleVariantLocale(article);
      if (locale) present.add(locale);
      for (const loc of article.localizations) {
        if (loc.translation_status === "review_needed" && locale === loc.locale) {
          outdated.push(loc.locale);
        }
      }
    }
    const presentLocales = [...present].sort();
    const missingLocales = requiredLocales.filter((locale) => !present.has(locale));
    return {
      externalId: group.externalId,
      presentLocales,
      missingLocales,
      outdatedLocales: [...new Set(outdated)].sort(),
      complete: missingLocales.length === 0,
    };
  });
}

export type TranslationBadge =
  | "source"
  | "complete"
  | "missing"
  | "outdated"
  | "partial"
  | "unknown";

export function translationBadgeForArticle(
  article: KnowledgeArticle,
  completeness: readonly TranslationCompleteness[],
): TranslationBadge {
  const identity = parseKnowledgeIdentityFromSlug(article.slug);
  const externalId = (article.external_id || identity?.externalId || article.id).toLowerCase();
  const row = completeness.find((entry) => entry.externalId.toLowerCase() === externalId);
  const locale = resolveArticleVariantLocale(article);
  if (!row || !locale) return "unknown";
  if (row.outdatedLocales.includes(locale)) return "outdated";
  // This row is a real source/variant for its locale.
  if (row.presentLocales.includes(locale) && row.missingLocales.length > 0) {
    return row.presentLocales.length === 1 ? "source" : "partial";
  }
  if (row.complete) return "complete";
  if (row.missingLocales.length > 0 && row.presentLocales.length === 0) return "missing";
  return "source";
}
