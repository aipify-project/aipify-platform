import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseKnowledgeEvolutionCenter } from "@/lib/platform-knowledge-evolution";
import { resolveArticleVariantLocale } from "@/lib/platform-knowledge-evolution/admin/article-locale";
import type { KnowledgeArticle } from "@/lib/platform-knowledge-evolution/types";
import { resolveKnowledgeTranslationIdentityKey, resolveSourceRevision } from "./identity";
import { mockTranslateKnowledgeUnit } from "./mock-provider";
import { translateKnowledgeUnitWithProvider } from "./provider";
import type {
  KnowledgeTranslationJobSnapshot,
  KnowledgeTranslationUnitPlan,
} from "./types";
import { validateTranslatedKnowledgeFields } from "./quality";

export const KNOWLEDGE_TRANSLATION_MAX_UNITS_PER_START = 20;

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

export async function executeKnowledgeTranslationJob(input: {
  supabase: SupabaseClient;
  job: KnowledgeTranslationJobSnapshot;
  mode: "mock" | "provider";
}): Promise<{
  results: KnowledgeTranslationUnitResult[];
  completed: number;
  failed: number;
  skipped: number;
}> {
  const { data, error } = await input.supabase.rpc("get_knowledge_evolution_center", {
    p_filters: {},
  });
  if (error) {
    throw new Error(error.message || "load_failed");
  }
  const parsed = parseKnowledgeEvolutionCenter(data);
  if (!parsed) throw new Error("invalid_response");

  const units = input.job.plan.units.filter(
    (unit) => unit.action === "translate" || unit.action === "refresh_outdated" || unit.action === "retry_failed",
  );
  const batch = units.slice(0, KNOWLEDGE_TRANSLATION_MAX_UNITS_PER_START);
  const results: KnowledgeTranslationUnitResult[] = [];

  for (const unit of batch) {
    results.push(await executeUnit(input.supabase, parsed.articles, unit, input.mode));
  }

  return {
    results,
    completed: results.filter((row) => row.status === "saved_draft").length,
    failed: results.filter((row) => row.status === "failed").length,
    skipped: results.filter((row) => row.status === "skipped" || row.status === "conflict").length,
  };
}

async function executeUnit(
  supabase: SupabaseClient,
  articles: readonly KnowledgeArticle[],
  unit: KnowledgeTranslationUnitPlan,
  mode: "mock" | "provider",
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

  const existing = articles.find((article) => {
    const locale = resolveArticleVariantLocale(article);
    return (
      locale === unit.targetLocale &&
      resolveKnowledgeTranslationIdentityKey(article) === unit.identityKey
    );
  });
  if (existing && unit.action === "translate") {
    return {
      identityKey: unit.identityKey,
      targetLocale: unit.targetLocale,
      status: "skipped",
      error: "target_already_exists",
      draftArticleId: existing.id,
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

  const { error } = await supabase.rpc("record_knowledge_evolution_action", {
    p_payload: {
      action: "create_article",
      title,
      summary: body,
      source: source.source,
      slug: translationSlug(unit.kind, unit.identityKey, unit.targetLocale),
      locale: unit.targetLocale,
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
    },
  });
  if (error) {
    return {
      identityKey: unit.identityKey,
      targetLocale: unit.targetLocale,
      status: "failed",
      error: error.message || "draft_save_failed",
      mock: mode === "mock",
    };
  }

  return {
    identityKey: unit.identityKey,
    targetLocale: unit.targetLocale,
    status: "saved_draft",
    mock: mode === "mock",
  };
}
