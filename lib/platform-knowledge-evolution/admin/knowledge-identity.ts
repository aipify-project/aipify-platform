/**
 * Stable knowledge identity across locales.
 * CSV imports use slug pkcsv-{kind}-{externalId}-{locale}.
 * Translations of the same FAQ/article share externalId (knowledge identity).
 */

export type KnowledgeIdentityRef = {
  kind: "faq" | "article" | "unknown";
  externalId: string;
  locale: string | null;
};

const IMPORT_SLUG =
  /^pkcsv-(faq|article)-(.+)-([a-z]{2,3}(?:-[a-z0-9]+)*)(?:-r\d+)?$/i;

export function parseKnowledgeIdentityFromSlug(slug: string): KnowledgeIdentityRef | null {
  const trimmed = slug.trim();
  if (!trimmed) return null;
  const match = IMPORT_SLUG.exec(trimmed);
  if (!match) {
    return {
      kind: "unknown",
      externalId: trimmed,
      locale: null,
    };
  }
  return {
    kind: match[1] === "article" ? "article" : "faq",
    externalId: match[2] ?? trimmed,
    locale: (match[3] ?? "").toLowerCase() || null,
  };
}

export function knowledgeIdentityKey(externalId: string): string {
  return externalId.trim().toLowerCase();
}

export function localeAwareImportKey(externalId: string, locale: string): string {
  return `${knowledgeIdentityKey(externalId)}::${locale.trim().toLowerCase()}`;
}

export type KnowledgeIdentityGroup<T extends { id: string; slug: string; title: string }> = {
  externalId: string;
  items: T[];
  locales: string[];
};

export function groupArticlesByKnowledgeIdentity<
  T extends {
    id: string;
    slug: string;
    title: string;
    external_id?: string | null;
    locale?: string | null;
  },
>(articles: readonly T[]): KnowledgeIdentityGroup<T>[] {
  const map = new Map<string, KnowledgeIdentityGroup<T>>();
  for (const article of articles) {
    const parsed = parseKnowledgeIdentityFromSlug(article.slug);
    const externalId = (article.external_id || parsed?.externalId || article.id).trim();
    const key = knowledgeIdentityKey(externalId);
    const existing = map.get(key);
    const locale = (article.locale || parsed?.locale || "").toLowerCase() || null;
    if (existing) {
      existing.items.push(article);
      if (locale && !existing.locales.includes(locale)) existing.locales.push(locale);
    } else {
      map.set(key, {
        externalId,
        items: [article],
        locales: locale ? [locale] : [],
      });
    }
  }
  return [...map.values()].sort((a, b) => a.externalId.localeCompare(b.externalId));
}
