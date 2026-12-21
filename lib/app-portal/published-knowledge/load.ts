import { createServiceRoleClient } from "@/lib/supabase/service-role";
import {
  isAppPublishedKnowledgeArticleEligible,
  knowledgeGroupKey,
  pickPublishedKnowledgeLocale,
  resolvePublishedKnowledgeLocale,
  type PublishedKnowledgeArticleRow,
} from "./eligibility";
import type { AppPublishedKnowledgeItem, AppPublishedKnowledgeList } from "./types";

const ARTICLE_COLUMNS =
  "id, title, slug, summary, locale, category_key, subcategory_key, external_id, published_at, updated_at, audiences, audience_classification_status, visibility_purposes, program_scope, workflow_status";

function asRow(value: unknown): PublishedKnowledgeArticleRow | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || !row.id) return null;
  return {
    id: row.id,
    title: typeof row.title === "string" ? row.title : null,
    slug: typeof row.slug === "string" ? row.slug : null,
    summary: typeof row.summary === "string" ? row.summary : null,
    locale: typeof row.locale === "string" ? row.locale : null,
    category_key: typeof row.category_key === "string" ? row.category_key : null,
    subcategory_key: typeof row.subcategory_key === "string" ? row.subcategory_key : null,
    external_id: typeof row.external_id === "string" ? row.external_id : null,
    published_at: typeof row.published_at === "string" ? row.published_at : null,
    updated_at: typeof row.updated_at === "string" ? row.updated_at : null,
    audiences: Array.isArray(row.audiences) ? row.audiences.map(String) : [],
    audience_classification_status:
      typeof row.audience_classification_status === "string"
        ? row.audience_classification_status
        : null,
    visibility_purposes: Array.isArray(row.visibility_purposes)
      ? row.visibility_purposes.map(String)
      : [],
    program_scope: typeof row.program_scope === "string" ? row.program_scope : null,
    workflow_status: typeof row.workflow_status === "string" ? row.workflow_status : null,
  };
}

function toItem(row: PublishedKnowledgeArticleRow, locale: string): AppPublishedKnowledgeItem | null {
  const title = (row.title ?? "").trim();
  if (!title) return null;
  const articleLocale = (row.locale ?? "").trim() || null;
  const articleMapped =
    resolvePublishedKnowledgeLocale(articleLocale) ?? (articleLocale ?? "").toLowerCase();
  return {
    id: row.id,
    title,
    slug: (row.slug ?? "").trim(),
    summary: (row.summary ?? "").trim(),
    locale: articleLocale,
    category_key: (row.category_key ?? "").trim() || null,
    subcategory_key: (row.subcategory_key ?? "").trim() || null,
    external_id: (row.external_id ?? "").trim() || null,
    published_at: row.published_at,
    updated_at: row.updated_at,
    translation_missing: !articleMapped || articleMapped !== locale,
    original_locale: articleLocale,
  };
}

async function loadEligiblePublishedArticles(): Promise<PublishedKnowledgeArticleRow[]> {
  const admin = createServiceRoleClient();
  const { data, error } = await admin
    .from("knowledge_evolution_articles")
    .select(ARTICLE_COLUMNS)
    .eq("workflow_status", "published")
    .contains("audiences", ["app_customer"])
    .limit(200);
  if (error) {
    throw new Error("knowledge_read_failed");
  }
  return (data ?? [])
    .map(asRow)
    .filter((row): row is PublishedKnowledgeArticleRow => row !== null)
    .filter(isAppPublishedKnowledgeArticleEligible);
}

function groupChosen(
  rows: PublishedKnowledgeArticleRow[],
  locale: string,
): PublishedKnowledgeArticleRow[] {
  const groups = new Map<string, PublishedKnowledgeArticleRow[]>();
  for (const row of rows) {
    const key = knowledgeGroupKey(row);
    const current = groups.get(key) ?? [];
    current.push(row);
    groups.set(key, current);
  }
  return [...groups.values()]
    .map((group) => pickPublishedKnowledgeLocale(group, locale))
    .filter((row): row is PublishedKnowledgeArticleRow => row !== null);
}

export async function listPublishedAppKnowledgeFromCore(input: {
  locale: string;
  category?: string | null;
  search?: string | null;
  limit?: number;
  offset?: number;
}): Promise<AppPublishedKnowledgeList> {
  const locale =
    resolvePublishedKnowledgeLocale(input.locale) ?? input.locale.trim().toLowerCase();
  const category = (input.category ?? "").trim() || null;
  const search = (input.search ?? "").trim().toLowerCase();
  const limit = Math.min(Math.max(input.limit ?? 20, 1), 50);
  const offset = Math.max(input.offset ?? 0, 0);
  const chosen = groupChosen(await loadEligiblePublishedArticles(), locale);
  const categories = new Map<string, number>();
  for (const row of chosen) {
    const key = (row.category_key ?? "").trim();
    if (!key) continue;
    categories.set(key, (categories.get(key) ?? 0) + 1);
  }
  const filtered = chosen
    .filter((row) => (category ? (row.category_key ?? "") === category : true))
    .filter((row) => {
      if (!search) return true;
      return [row.title, row.summary, row.category_key]
        .map((value) => (value ?? "").toLowerCase())
        .some((value) => value.includes(search));
    })
    .sort((left, right) =>
      String(right.published_at ?? right.updated_at ?? "").localeCompare(
        String(left.published_at ?? left.updated_at ?? ""),
      ),
    );
  const items = filtered
    .slice(offset, offset + limit)
    .map((row) => toItem(row, locale))
    .filter((item): item is AppPublishedKnowledgeItem => item !== null);
  return {
    found: true,
    locale,
    total: filtered.length,
    limit,
    offset,
    categories: [...categories.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, count]) => ({ key, count })),
    items,
  };
}

export async function getPublishedAppKnowledgeArticleFromCore(input: {
  articleRef: string;
  locale: string;
}): Promise<AppPublishedKnowledgeItem | null> {
  const locale =
    resolvePublishedKnowledgeLocale(input.locale) ?? input.locale.trim().toLowerCase();
  const ref = input.articleRef.trim();
  if (!ref) return null;
  const rows = await loadEligiblePublishedArticles();
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref);
  const source = uuid
    ? rows.find((row) => row.id === ref) ?? null
    : pickPublishedKnowledgeLocale(
        rows.filter((row) => (row.slug ?? "") === ref),
        locale,
      );
  if (!source) return null;
  const group = rows.filter((row) => knowledgeGroupKey(row) === knowledgeGroupKey(source));
  const chosen = pickPublishedKnowledgeLocale(group, locale) ?? source;
  return toItem(chosen, locale);
}
