import type { SalesGuideArticleMeta } from "./catalog";
import type { SalesGuideFaqText, SalesGuideLocalePack } from "./types";

function haystack(parts: Array<string | string[] | undefined>): string {
  return parts
    .flatMap((part) => (Array.isArray(part) ? part : part ? [part] : []))
    .join(" ")
    .toLowerCase();
}

export function salesGuideMatchesQuery(query: string, text: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  if (text.includes(needle)) return true;
  const tokens = needle.split(/[^\p{L}\p{N}]+/u).filter((token) => token.length >= 4);
  if (tokens.length === 0) return false;
  const hits = tokens.filter((token) => text.includes(token)).length;
  return hits >= Math.min(2, tokens.length);
}

export function searchSalesGuideArticles(
  pack: SalesGuideLocalePack,
  articles: SalesGuideArticleMeta[],
  query: string,
  categoryId: string | null,
  product: string | null,
): SalesGuideArticleMeta[] {
  return articles.filter((article) => {
    if (categoryId && article.categoryId !== categoryId) return false;
    if (product && product !== "all" && article.product !== product && article.product !== "general") {
      return false;
    }
    const text = pack.articles[article.id];
    if (!text) return false;
    return salesGuideMatchesQuery(
      query,
      haystack([
        article.id,
        text.title,
        text.summary,
        text.synonyms,
        text.intro,
        text.steps,
        text.example,
        text.questions,
        text.mistakes,
        text.next,
      ]),
    );
  });
}

export function searchSalesGuideFaq(
  pack: SalesGuideLocalePack,
  query: string,
): Array<{ id: string; text: SalesGuideFaqText }> {
  return Object.entries(pack.faq)
    .filter(([, text]) =>
      salesGuideMatchesQuery(query, haystack([text.question, text.answer, text.articles])),
    )
    .map(([id, text]) => ({ id, text }));
}
