import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadKnowledgeAdminCatalog } from "@/lib/platform-knowledge-evolution/admin/load-admin-catalog";
import { recordKnowledgeAdminAction } from "@/lib/platform-knowledge-evolution/admin/record-action";
import { loadAuthoritativeActiveLocales } from "@/lib/global-language-center/load-active-locales";
import { listAuthoritativeEnabledLocalesForFaq } from "@/lib/platform-kompis/locale-contract";
import type { KnowledgeArticle } from "@/lib/platform-knowledge-evolution/types";
import {
  knowledgeTranslationUnitKey,
  listPendingKnowledgeTranslationUnits,
  translationTargetExists,
} from "./execute-batch";
import { resolveSourceRevision } from "./identity";
import { mockTranslateKnowledgeUnit } from "./mock-provider";
import { translateKnowledgeUnitWithProvider } from "./provider";
import type {
  KnowledgeTranslationJobSnapshot,
  KnowledgeTranslationUnitPlan,
} from "./types";
import { validateTranslatedKnowledgeFields } from "./quality";

export const KNOWLEDGE_TRANSLATION_MAX_UNITS_PER_START = 20;
export const KNOWLEDGE_TRANSLATION_START_BUDGET_MS = 45_000;

export type KnowledgeTranslationUnitResult = {
  identityKey: string;
  targetLocale: string;
  status: "saved_draft" | "skipped" | "failed" | "conflict";
  draftArticleId?: string;
  error?: string;
  mock: boolean;
};

function translationSlug(kind: string, identityKey: string, locale: string): string {
  return `pkcsv-${kind}-${identityKey}-${locale}`.toLowerCase();
}

function translationExternalId(identityKey: string, locale: string): string {
  return `${identityKey}-${locale}`.toLowerCase();
}

export function isKnowledgeTranslationMockAllowed(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
  return url.includes("auedugihkduoaikfusqe");
}

async function loadCenterArticles(
  supabase: SupabaseClient,
): Promise<KnowledgeArticle[]> {
  const loaded = await loadKnowledgeAdminCatalog(supabase);
  if (!loaded.articles) {
    throw new Error(loaded.error?.message || "load_failed");
  }
  return loaded.articles;
}

export async function executeKnowledgeTranslationJob(input: {
  supabase: SupabaseClient;
  job: KnowledgeTranslationJobSnapshot;
  mode: "mock" | "provider";
  excludeKeys?: readonly string[];
}): Promise<{
  results: KnowledgeTranslationUnitResult[];
  completed: number;
  failed: number;
  skipped: number;
  remaining: number;
}> {
  const startedAt = Date.now();
  const excludeKeys = new Set(
    (input.excludeKeys ?? []).map((value) => value.trim().toLowerCase()).filter(Boolean),
  );
  const results: KnowledgeTranslationUnitResult[] = [];
  const loadedLocales = await loadAuthoritativeActiveLocales(input.supabase);
  const faqLocales = [...listAuthoritativeEnabledLocalesForFaq(loadedLocales.options)];
  let articles = await loadCenterArticles(input.supabase);

  while (Date.now() - startedAt < KNOWLEDGE_TRANSLATION_START_BUDGET_MS) {
    const pending = listPendingKnowledgeTranslationUnits({
      units: input.job.plan.units,
      articles,
      excludeKeys,
    });
    if (pending.length === 0) break;

    const batch = pending.slice(0, KNOWLEDGE_TRANSLATION_MAX_UNITS_PER_START);
    for (const unit of batch) {
      const result = await executeUnit(input.supabase, articles, unit, input.mode, faqLocales);
      results.push(result);
      if (result.status === "failed" || result.status === "conflict") {
        excludeKeys.add(knowledgeTranslationUnitKey(unit));
      }
    }
    articles = await loadCenterArticles(input.supabase);
  }

  const remaining = listPendingKnowledgeTranslationUnits({
    units: input.job.plan.units,
    articles,
    excludeKeys,
  }).length;

  return {
    results,
    completed: results.filter((row) => row.status === "saved_draft").length,
    failed: results.filter((row) => row.status === "failed").length,
    skipped: results.filter((row) => row.status === "skipped" || row.status === "conflict").length,
    remaining,
  };
}

async function executeUnit(
  supabase: SupabaseClient,
  articles: readonly KnowledgeArticle[],
  unit: KnowledgeTranslationUnitPlan,
  mode: "mock" | "provider",
  faqLocales: readonly string[],
): Promise<KnowledgeTranslationUnitResult> {
  const source = articles.find((article) => article.id === unit.sourceArticleId);
  if (!source) {
    return {
      identityKey: unit.identityKey,
      targetLocale: unit.targetLocale,
      status: "failed",
      error: "source_not_found",
      mock: mode === "mock",
    };
  }
  if (resolveSourceRevision(source) !== unit.sourceRevision) {
    return {
      identityKey: unit.identityKey,
      targetLocale: unit.targetLocale,
      status: "conflict",
      error: "source_revision_changed",
      mock: mode === "mock",
    };
  }

  if (unit.action === "translate" && translationTargetExists(articles, unit)) {
    const existing = articles.find((article) => translationTargetExists([article], unit));
    return {
      identityKey: unit.identityKey,
      targetLocale: unit.targetLocale,
      status: "skipped",
      error: "target_already_exists",
      draftArticleId: existing?.id,
      mock: mode === "mock",
    };
  }

  const translated =
    mode === "mock"
      ? mockTranslateKnowledgeUnit({
          sourceTitle: source.title,
          sourceBody: source.summary,
          targetLocale: unit.targetLocale,
        })
      : await translateKnowledgeUnitWithProvider({
          sourceLocale: unit.sourceLocale,
          targetLocale: unit.targetLocale,
          title: source.title,
          body: source.summary,
        });

  if ("ok" in translated && translated.ok === false) {
    return {
      identityKey: unit.identityKey,
      targetLocale: unit.targetLocale,
      status: "failed",
      error: translated.code,
      mock: false,
    };
  }

  const title = "title" in translated ? translated.title : "";
  const body = "body" in translated ? translated.body : "";
  const issues = validateTranslatedKnowledgeFields({
    sourceTitle: source.title,
    sourceBody: source.summary,
    translatedTitle: title,
    translatedBody: body,
  });
  if (issues.some((issue) => issue.code === "empty_title" || issue.code === "empty_body")) {
    return {
      identityKey: unit.identityKey,
      targetLocale: unit.targetLocale,
      status: "failed",
      error: "quality_rejected",
      mock: mode === "mock",
    };
  }

  const slug = translationSlug(unit.kind, unit.identityKey, unit.targetLocale);
  const recorded = await recordKnowledgeAdminAction(supabase, {
    action: "create_article",
    title,
    summary: body,
    source: source.source,
    slug,
    locale: unit.targetLocale,
    locales: [...faqLocales],
    external_id: translationExternalId(unit.identityKey, unit.targetLocale),
    category_key: source.category_key ?? null,
    subcategory_key: source.subcategory_key ?? null,
    audiences: source.audiences ?? [],
    visibility_purposes: source.visibility_purposes ?? [],
    product_refs: source.product_refs ?? [],
    panel_refs: source.panel_refs ?? [],
    program_scope: source.program_scope ?? null,
    ownership_scope: "aipify_internal",
    source_ref: source.id,
    source_content_hash: unit.sourceRevision,
  });
  if (recorded.error) {
    return {
      identityKey: unit.identityKey,
      targetLocale: unit.targetLocale,
      status: "failed",
      error: recorded.error.message || "draft_save_failed",
      mock: mode === "mock",
    };
  }

  return {
    identityKey: unit.identityKey,
    targetLocale: unit.targetLocale,
    status: "saved_draft",
    draftArticleId: recorded.articleId ?? undefined,
    mock: mode === "mock",
  };
}
