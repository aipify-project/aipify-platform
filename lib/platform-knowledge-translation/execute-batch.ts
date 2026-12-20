import { resolveArticleVariantLocale } from "@/lib/platform-knowledge-evolution/admin/article-locale";
import type { KnowledgeArticle } from "@/lib/platform-knowledge-evolution/types";
import { resolveKnowledgeTranslationIdentityKey } from "./identity";
import type { KnowledgeTranslationUnitPlan } from "./types";

export function knowledgeTranslationUnitKey(unit: {
  identityKey: string;
  targetLocale: string;
}): string {
  return `${unit.identityKey}::${unit.targetLocale}`.trim().toLowerCase();
}

export function translationTargetExists(
  articles: readonly KnowledgeArticle[],
  unit: Pick<KnowledgeTranslationUnitPlan, "identityKey" | "targetLocale">,
): boolean {
  return articles.some((article) => {
    const locale = resolveArticleVariantLocale(article);
    return (
      locale === unit.targetLocale &&
      resolveKnowledgeTranslationIdentityKey(article) === unit.identityKey
    );
  });
}

/** Units that still need work. Already-saved missing-only targets do not occupy the batch. */
export function listPendingKnowledgeTranslationUnits(input: {
  units: readonly KnowledgeTranslationUnitPlan[];
  articles: readonly KnowledgeArticle[];
  excludeKeys?: ReadonlySet<string>;
}): KnowledgeTranslationUnitPlan[] {
  return input.units.filter((unit) => {
    if (
      unit.action !== "translate" &&
      unit.action !== "refresh_outdated" &&
      unit.action !== "retry_failed"
    ) {
      return false;
    }
    if (input.excludeKeys?.has(knowledgeTranslationUnitKey(unit))) return false;
    if (unit.action === "translate" && translationTargetExists(input.articles, unit)) {
      return false;
    }
    return true;
  });
}
