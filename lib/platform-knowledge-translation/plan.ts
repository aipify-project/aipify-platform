import type { KnowledgeArticle } from "@/lib/platform-knowledge-evolution/types";
import { toTranslationSourceRow } from "./identity";
import {
  KNOWLEDGE_TRANSLATION_SOURCE_LOCALE,
  type KnowledgeTranslationContentKind,
  type KnowledgeTranslationMode,
  type KnowledgeTranslationPlanSummary,
  type KnowledgeTranslationScope,
  type KnowledgeTranslationUnitPlan,
} from "./types";
import { estimateKnowledgeTranslationCost } from "./cost";

export type BuildKnowledgeTranslationPlanInput = {
  articles: readonly KnowledgeArticle[];
  scope: KnowledgeTranslationScope;
  mode: KnowledgeTranslationMode;
  targetLocales: readonly string[];
  selectedIds?: readonly string[];
  selectedCategoryKeys?: readonly string[];
  sourceLocale?: string;
};

function scopeKind(scope: KnowledgeTranslationScope): KnowledgeTranslationContentKind | "both" {
  if (scope.includes("faq")) return "faq";
  if (scope.includes("article")) return "article";
  return "both";
}

function isSelectedScope(scope: KnowledgeTranslationScope): boolean {
  return scope === "selected_faq" || scope === "selected_articles";
}

function matchesScope(
  row: NonNullable<ReturnType<typeof toTranslationSourceRow>>,
  input: BuildKnowledgeTranslationPlanInput,
): boolean {
  const kind = scopeKind(input.scope);
  if (kind !== "both" && row.kind !== kind) return false;

  if (
    input.scope === "selected_articles" ||
    input.scope === "selected_faq"
  ) {
    const ids = new Set((input.selectedIds ?? []).map((id) => id.trim()));
    if (!ids.size || !ids.has(row.source.id)) return false;
  }

  if (input.scope === "selected_categories_articles") {
    if (row.kind !== "article") return false;
    const cats = new Set(
      (input.selectedCategoryKeys ?? []).map((key) => key.trim().toLowerCase()),
    );
    if (!cats.size) return false;
    const category = (row.source.category_key || "").trim().toLowerCase();
    if (!cats.has(category)) return false;
  }

  return true;
}

export function buildKnowledgeTranslationPlan(
  input: BuildKnowledgeTranslationPlanInput,
): KnowledgeTranslationPlanSummary {
  const explicitSourceLocale = (input.sourceLocale || "").trim().toLowerCase();
  const selectedIds = new Set((input.selectedIds ?? []).map((id) => id.trim()).filter(Boolean));
  const summaryExcludedLocale =
    explicitSourceLocale ||
    (isSelectedScope(input.scope) ? "" : KNOWLEDGE_TRANSLATION_SOURCE_LOCALE);
  const targets = [
    ...new Set(
      input.targetLocales
        .map((locale) => locale.trim().toLowerCase())
        .filter((locale) => locale && locale !== summaryExcludedLocale),
    ),
  ].sort();

  const rows = input.articles
    .map(toTranslationSourceRow)
    .filter((row): row is NonNullable<typeof row> => Boolean(row));

  const byIdentity = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = `${row.kind}::${row.identityKey}`;
    const list = byIdentity.get(key) ?? [];
    list.push(row);
    byIdentity.set(key, list);
  }

  const units: KnowledgeTranslationUnitPlan[] = [];
  let skipped = 0;
  let outdated = 0;
  let conflicts = 0;
  const uniqueSources = new Set<string>();

  for (const [, group] of byIdentity) {
    let source = explicitSourceLocale
      ? group.find((row) => row.locale === explicitSourceLocale)
      : undefined;
    if (!explicitSourceLocale && isSelectedScope(input.scope)) {
      source = group.find((row) => selectedIds.has(row.source.id));
    }
    if (!explicitSourceLocale && !isSelectedScope(input.scope)) {
      source =
        group.find((row) => row.locale === KNOWLEDGE_TRANSLATION_SOURCE_LOCALE) ?? group[0];
    }
    if (!source || !matchesScope(source, input)) continue;
    uniqueSources.add(`${source.kind}::${source.identityKey}`);
    const unitSourceLocale = source.locale;

    for (const targetLocale of targets) {
      if (targetLocale === unitSourceLocale) continue;
      const existing = group.find((row) => row.locale === targetLocale);
      const chars =
        (source.source.title?.length ?? 0) + (source.source.summary?.length ?? 0);

      if (!existing) {
        if (input.mode === "retry_failed") {
          skipped += 1;
          units.push({
            kind: source.kind,
            identityKey: source.identityKey,
            sourceArticleId: source.source.id,
            sourceExternalId: source.source.external_id || source.identityKey,
            sourceLocale: unitSourceLocale,
            sourceRevision: source.revision,
            targetLocale,
            action: "skip_existing",
            estimatedInputChars: chars,
          });
          continue;
        }
        units.push({
          kind: source.kind,
          identityKey: source.identityKey,
          sourceArticleId: source.source.id,
          sourceExternalId: source.source.external_id || source.identityKey,
          sourceLocale: unitSourceLocale,
          sourceRevision: source.revision,
          targetLocale,
          action: "translate",
          estimatedInputChars: chars,
        });
        continue;
      }

      const existingRevision =
        existing.source.source_content_hash ||
        `${existing.source.updated_at}::${existing.source.title.length}`;
      const isOutdated =
        Boolean(source.revision) &&
        existingRevision !== source.revision &&
        existing.source.workflow_status !== "published";

      if (existing.source.workflow_status === "published" && input.mode === "refresh_outdated_as_draft") {
        // Published target: never silent overwrite — plan as conflict for human review.
        conflicts += 1;
        units.push({
          kind: source.kind,
          identityKey: source.identityKey,
          sourceArticleId: source.source.id,
          sourceExternalId: source.source.external_id || source.identityKey,
          sourceLocale: unitSourceLocale,
          sourceRevision: source.revision,
          targetLocale,
          action: "skip_existing",
          estimatedInputChars: chars,
        });
        continue;
      }

      if (input.mode === "refresh_outdated_as_draft" && isOutdated) {
        outdated += 1;
        units.push({
          kind: source.kind,
          identityKey: source.identityKey,
          sourceArticleId: source.source.id,
          sourceExternalId: source.source.external_id || source.identityKey,
          sourceLocale: unitSourceLocale,
          sourceRevision: source.revision,
          targetLocale,
          action: "refresh_outdated",
          estimatedInputChars: chars,
        });
        continue;
      }

      skipped += 1;
      units.push({
        kind: source.kind,
        identityKey: source.identityKey,
        sourceArticleId: source.source.id,
        sourceExternalId: source.source.external_id || source.identityKey,
        sourceLocale: unitSourceLocale,
        sourceRevision: source.revision,
        targetLocale,
        action: "skip_existing",
        estimatedInputChars: chars,
      });
    }
  }

  const toTranslate = units.filter(
    (unit) => unit.action === "translate" || unit.action === "refresh_outdated",
  );
  const unitSourceLocales = [...new Set(units.map((unit) => unit.sourceLocale).filter(Boolean))];
  const sourceLocale =
    explicitSourceLocale ||
    (unitSourceLocales.length === 1
      ? unitSourceLocales[0]
      : unitSourceLocales.length > 1
        ? "auto"
        : isSelectedScope(input.scope)
          ? "auto"
          : KNOWLEDGE_TRANSLATION_SOURCE_LOCALE);
  const cost = estimateKnowledgeTranslationCost(toTranslate);

  return {
    sourceLocale,
    mode: input.mode,
    scope: input.scope,
    uniqueSourceCount: uniqueSources.size,
    targetLocales: targets,
    unitsToTranslate: toTranslate.length,
    unitsSkippedExisting: skipped,
    unitsOutdated: outdated,
    unitsConflict: conflicts,
    cost,
    units,
  };
}
