import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseKnowledgeArticles } from "@/lib/platform-knowledge-evolution/parse";
import {
  EMPTY_KNOWLEDGE_ADMIN_FILTERS,
  type KnowledgeAdminFilters,
} from "./filters";
import {
  KNOWLEDGE_ADMIN_LIST_MAX_PAGE_SIZE,
  parseCenterArticles,
} from "./admin-list";
import type { KnowledgeBulkKind } from "./bulk-actions";
import type { KnowledgeArticle } from "../types";
import { filterArticlesByContentKind } from "./content-kind";

function rpcMissing(error: { message?: string; code?: string } | null): boolean {
  const message = (error?.message ?? "").toLowerCase();
  const code = error?.code ?? "";
  return (
    code === "PGRST202" ||
    code === "42883" ||
    message.includes("could not find the function") ||
    message.includes("does not exist")
  );
}

async function loadCenterArticles(
  supabase: SupabaseClient,
): Promise<{ articles: KnowledgeArticle[] | null; error: { message?: string; code?: string } | null }> {
  const { data, error } = await supabase.rpc("get_knowledge_evolution_center", {
    p_filters: {},
  });
  if (error) return { articles: null, error };
  return { articles: parseCenterArticles(data), error: null };
}

export async function loadKnowledgeAdminArticlesForKind(input: {
  supabase: SupabaseClient;
  kind: KnowledgeBulkKind;
  filters?: KnowledgeAdminFilters;
  articleIds?: readonly string[];
}): Promise<{
  articles: KnowledgeArticle[] | null;
  error: { message?: string; code?: string } | null;
  persistence: "core_rpc" | "center_fallback";
}> {
  const filters = input.filters ?? EMPTY_KNOWLEDGE_ADMIN_FILTERS;
  const collected: KnowledgeArticle[] = [];
  let page = 0;
  let matchingCount = Number.POSITIVE_INFINITY;

  while (collected.length < matchingCount && page < 200) {
    const listed = await input.supabase.rpc("list_platform_knowledge_admin_articles", {
      p_kind: input.kind,
      p_filters: {
        ...filters,
        articleIds: input.articleIds?.length ? [...input.articleIds] : undefined,
      },
      p_limit: KNOWLEDGE_ADMIN_LIST_MAX_PAGE_SIZE,
      p_offset: page * KNOWLEDGE_ADMIN_LIST_MAX_PAGE_SIZE,
      p_ids_only: false,
    });
    if (listed.error) {
      if (!rpcMissing(listed.error) && page === 0) {
        return { articles: null, error: listed.error, persistence: "core_rpc" };
      }
      break;
    }
    const payload =
      listed.data && typeof listed.data === "object"
        ? (listed.data as Record<string, unknown>)
        : null;
    const pageArticles = parseKnowledgeArticles(payload?.articles);
    matchingCount =
      typeof payload?.matchingCount === "number" ? payload.matchingCount : pageArticles.length;
    collected.push(...pageArticles);
    if (pageArticles.length === 0) break;
    page += 1;
  }

  if (collected.length > 0 || matchingCount === 0) {
    return { articles: collected, error: null, persistence: "core_rpc" };
  }

  const fallback = await loadCenterArticles(input.supabase);
  if (!fallback.articles) {
    return { articles: null, error: fallback.error, persistence: "center_fallback" };
  }
  let articles = filterArticlesByContentKind(fallback.articles, input.kind);
  if (input.articleIds?.length) {
    const ids = new Set(input.articleIds);
    articles = articles.filter((article) => ids.has(article.id));
  }
  return { articles, error: null, persistence: "center_fallback" };
}

export async function loadKnowledgeAdminCatalog(
  supabase: SupabaseClient,
): Promise<{
  articles: KnowledgeArticle[] | null;
  error: { message?: string; code?: string } | null;
}> {
  const faq = await loadKnowledgeAdminArticlesForKind({ supabase, kind: "faq" });
  if (!faq.articles) return { articles: null, error: faq.error };
  if (faq.persistence === "center_fallback") {
    const center = await loadCenterArticles(supabase);
    return { articles: center.articles, error: center.error };
  }
  const articles = await loadKnowledgeAdminArticlesForKind({ supabase, kind: "article" });
  if (!articles.articles) return { articles: null, error: articles.error };
  return { articles: [...faq.articles, ...articles.articles], error: null };
}
