import { listAuthoritativeEnabledLocalesForFaq } from "@/lib/platform-kompis/locale-contract";
import type { KnowledgeArticle } from "../types";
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

export function evaluateTranslationCompleteness(
  articles: readonly KnowledgeArticle[],
  requiredLocales: readonly string[] = listAuthoritativeEnabledLocalesForFaq(),
): TranslationCompleteness[] {
  const groups = groupArticlesByKnowledgeIdentity(articles);
  return groups.map((group) => {
    const present = new Set<string>();
    const outdated: string[] = [];
    for (const article of group.items) {
      const fromSlug = parseKnowledgeIdentityFromSlug(article.slug)?.locale;
      if (fromSlug) present.add(fromSlug);
      for (const loc of article.localizations) {
        present.add(loc.locale);
        if (
          loc.translation_status === "review_needed" ||
          article.health_status === "outdated" ||
          article.health_status === "needs_review"
        ) {
          outdated.push(loc.locale);
        }
      }
      if (article.health_status === "outdated" && fromSlug) outdated.push(fromSlug);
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

export function translationBadgeForArticle(
  article: KnowledgeArticle,
  completeness: readonly TranslationCompleteness[],
): "complete" | "missing" | "outdated" | "partial" {
  const identity = parseKnowledgeIdentityFromSlug(article.slug);
  const row = completeness.find(
    (entry) =>
      entry.externalId.toLowerCase() === (identity?.externalId || article.id).toLowerCase(),
  );
  if (!row) return "partial";
  const locale = identity?.locale;
  if (locale && row.outdatedLocales.includes(locale)) return "outdated";
  if (row.complete) return "complete";
  if (row.missingLocales.length > 0 && row.presentLocales.length > 0) return "partial";
  if (row.missingLocales.length > 0) return "missing";
  return "complete";
}
