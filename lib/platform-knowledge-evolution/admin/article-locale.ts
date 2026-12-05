import type { KnowledgeArticle } from "../types";
import { parseKnowledgeIdentityFromSlug } from "./knowledge-identity";

/**
 * Actual variant locale for a knowledge row.
 * Prefer durable Core `locale` column; fall back to CSV slug identity.
 * Pending localization rows are never treated as additional present translations.
 */
export function resolveArticleVariantLocale(
  article: Pick<KnowledgeArticle, "slug" | "locale"> & {
    localizations?: readonly { locale: string; translation_status?: string }[];
  },
): string | null {
  const fromColumn = article.locale?.trim().toLowerCase();
  if (fromColumn) return fromColumn;
  const fromSlug = parseKnowledgeIdentityFromSlug(article.slug)?.locale;
  if (fromSlug) return fromSlug;
  return null;
}

/** Localizations that count as real translations of this variant (not phantom pending shells). */
export function listActualPresentLocalesForArticle(
  article: Pick<KnowledgeArticle, "slug" | "locale" | "localizations">,
): string[] {
  const primary = resolveArticleVariantLocale(article);
  if (!primary) return [];
  return [primary];
}
