/**
 * Distinguish FAQ vs article rows in the shared knowledge_evolution_articles store.
 * Kind is derived from slug / external_id / source — never by treating all internal docs as FAQ.
 */

export type KnowledgeContentKind = "faq" | "article";

type Kindable = {
  slug: string;
  source?: string | null;
  external_id?: string | null;
};

export function resolvePlatformKnowledgeContentKind(
  article: Kindable,
): KnowledgeContentKind {
  const slug = (article.slug || "").toLowerCase();
  const externalId = (article.external_id || "").toLowerCase();
  if (slug.startsWith("pkcsv-faq-") || externalId.startsWith("aipify-academy-faq-")) {
    return "faq";
  }
  if (
    slug.startsWith("pkcsv-article-") ||
    externalId.startsWith("aipify-academy-articles-")
  ) {
    return "article";
  }
  if (article.source === "faq_update") return "faq";
  return "article";
}

export function filterArticlesByContentKind<T extends Kindable>(
  articles: readonly T[],
  kind: KnowledgeContentKind,
): T[] {
  return articles.filter(
    (article) => resolvePlatformKnowledgeContentKind(article) === kind,
  );
}
