import { parseKnowledgeIdentityFromSlug } from "@/lib/platform-knowledge-evolution/admin/knowledge-identity";
import { resolvePlatformKnowledgeContentKind } from "@/lib/platform-knowledge-evolution/admin/content-kind";
import type { KnowledgeArticle } from "@/lib/platform-knowledge-evolution/types";
import { resolveArticleVariantLocale } from "@/lib/platform-knowledge-evolution/admin/article-locale";
import type { KnowledgeTranslationContentKind } from "./types";

/**
 * Stable translation identity across locales.
 * Locale-suffixed external_ids (…-no / …-sv) share one identity key.
 */
export function resolveKnowledgeTranslationIdentityKey(article: {
  id: string;
  slug: string;
  external_id?: string | null;
  locale?: string | null;
}): string {
  const fromSlug = parseKnowledgeIdentityFromSlug(article.slug);
  if (fromSlug && fromSlug.kind !== "unknown" && fromSlug.externalId) {
    return fromSlug.externalId.trim().toLowerCase();
  }
  const externalId = (article.external_id || "").trim();
  const locale = (article.locale || fromSlug?.locale || "").trim().toLowerCase();
  if (externalId && locale && externalId.toLowerCase().endsWith(`-${locale}`)) {
    return externalId.slice(0, -(locale.length + 1)).toLowerCase();
  }
  if (externalId) return externalId.toLowerCase();
  return article.id.toLowerCase();
}

export function resolveSourceRevision(article: KnowledgeArticle): string {
  const hash = (article.source_content_hash || "").trim();
  if (hash) return hash;
  return `${article.updated_at}::${article.title.length}::${article.summary.length}`;
}

export type KnowledgeTranslationSourceRow = {
  kind: KnowledgeTranslationContentKind;
  identityKey: string;
  source: KnowledgeArticle;
  locale: string;
  revision: string;
};

export function toTranslationSourceRow(
  article: KnowledgeArticle,
): KnowledgeTranslationSourceRow | null {
  const locale = resolveArticleVariantLocale(article);
  if (!locale) return null;
  return {
    kind: resolvePlatformKnowledgeContentKind(article),
    identityKey: resolveKnowledgeTranslationIdentityKey(article),
    source: article,
    locale,
    revision: resolveSourceRevision(article),
  };
}
