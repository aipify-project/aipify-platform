import { parseKnowledgeArticles, parseKnowledgeEvolutionCenter } from "../parse";
import type { KnowledgeArticle } from "../types";
import { resolvePlatformKnowledgeContentKind } from "./content-kind";
import {
  EMPTY_KNOWLEDGE_ADMIN_FILTERS,
  enrichArticleForAdmin,
  filterKnowledgeAdminArticles,
  type KnowledgeAdminArticleView,
  type KnowledgeAdminFilters,
} from "./filters";
import {
  buildKnowledgeLocaleFilterOptions,
  localeOptionsFromCounts,
} from "./locale-filters";
import { evaluateTranslationCompleteness } from "./translation-status";
import type { KnowledgeBulkKind } from "./bulk-actions";

export const KNOWLEDGE_ADMIN_LIST_PAGE_SIZE = 12;
export const KNOWLEDGE_ADMIN_LIST_MAX_PAGE_SIZE = 50;
export const KNOWLEDGE_ADMIN_LIST_MAX_IDS = 5000;

export type KnowledgeAdminListRequest = {
  kind: KnowledgeBulkKind;
  filters: KnowledgeAdminFilters;
  page: number;
  pageSize: number;
  idsOnly: boolean;
};

export type KnowledgeAdminListPage = {
  articles: KnowledgeAdminArticleView[];
  matchingIds: string[];
  matchingCount: number;
  kindCount: number;
  page: number;
  pageSize: number;
  localeOptions: ReturnType<typeof buildKnowledgeLocaleFilterOptions>;
  categoryCounts: Record<string, number>;
  completeness: ReturnType<typeof evaluateTranslationCompleteness>;
};

export function parseKnowledgeAdminFilters(raw: unknown): KnowledgeAdminFilters {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    locale: typeof source.locale === "string" ? source.locale : "all",
    categoryKey: typeof source.categoryKey === "string" ? source.categoryKey : "all",
    subcategoryKey:
      typeof source.subcategoryKey === "string" ? source.subcategoryKey : "all",
    productKey: typeof source.productKey === "string" ? source.productKey : "all",
    panelKey: typeof source.panelKey === "string" ? source.panelKey : "all",
    audience:
      typeof source.audience === "string"
        ? (source.audience as KnowledgeAdminFilters["audience"])
        : "all",
    workflowStatus:
      typeof source.workflowStatus === "string"
        ? (source.workflowStatus as KnowledgeAdminFilters["workflowStatus"])
        : "all",
    query: typeof source.query === "string" ? source.query : "",
  };
}

export function parseKnowledgeAdminListRequest(
  raw: Record<string, unknown>,
): KnowledgeAdminListRequest | null {
  const kind = raw.kind === "faq" || raw.kind === "article" ? raw.kind : null;
  if (!kind) return null;
  const pageSizeRaw = typeof raw.page_size === "number" ? raw.page_size : KNOWLEDGE_ADMIN_LIST_PAGE_SIZE;
  return {
    kind,
    filters: parseKnowledgeAdminFilters(raw.filters ?? EMPTY_KNOWLEDGE_ADMIN_FILTERS),
    page: Math.max(0, Math.floor(typeof raw.page === "number" ? raw.page : 0)),
    pageSize: Math.min(
      KNOWLEDGE_ADMIN_LIST_MAX_PAGE_SIZE,
      Math.max(1, Math.floor(pageSizeRaw)),
    ),
    idsOnly: raw.ids_only === true,
  };
}

function categoryCountsFor(
  articles: readonly KnowledgeAdminArticleView[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const article of articles) {
    const key = article.categoryKey?.trim() || "";
    const sub = article.subcategoryKey?.trim() || "";
    if (!key) {
      counts.__unassigned__ = (counts.__unassigned__ ?? 0) + 1;
      continue;
    }
    counts[key] = (counts[key] ?? 0) + 1;
    if (sub) counts[sub] = (counts[sub] ?? 0) + 1;
  }
  return counts;
}

export function buildKnowledgeAdminListPage(input: {
  articles: readonly KnowledgeArticle[];
  request: KnowledgeAdminListRequest;
}): KnowledgeAdminListPage {
  const kindRows = input.articles
    .filter((article) => resolvePlatformKnowledgeContentKind(article) === input.request.kind)
    .map(enrichArticleForAdmin);
  const matching = filterKnowledgeAdminArticles(kindRows, input.request.filters);
  const matchingIds = matching.map((article) => article.id).slice(0, KNOWLEDGE_ADMIN_LIST_MAX_IDS);
  const start = input.request.page * input.request.pageSize;
  const pageRows = input.request.idsOnly
    ? []
    : matching.slice(start, start + input.request.pageSize);
  const pageIdentities = new Set(
    pageRows.map((article) => article.externalId || article.id),
  );
  const completenessSource = kindRows.filter((article) =>
    pageIdentities.has(article.externalId || article.id),
  );

  return {
    articles: pageRows,
    matchingIds,
    matchingCount: matching.length,
    kindCount: kindRows.length,
    page: input.request.page,
    pageSize: input.request.pageSize,
    localeOptions: buildKnowledgeLocaleFilterOptions(kindRows),
    categoryCounts: categoryCountsFor(kindRows),
    completeness: evaluateTranslationCompleteness(
      completenessSource.length > 0 ? completenessSource : pageRows,
    ),
  };
}

export function parseCenterArticles(data: unknown): KnowledgeArticle[] | null {
  const parsed = parseKnowledgeEvolutionCenter(data);
  return parsed?.articles ?? null;
}

function asCountMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object") return {};
  const counts: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const n = typeof value === "number" ? value : Number(value);
    if (key && Number.isFinite(n)) counts[key] = n;
  }
  return counts;
}

export function normalizeKnowledgeAdminListPayload(
  raw: unknown,
): KnowledgeAdminListPage | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const articles = parseKnowledgeArticles(row.articles).map(enrichArticleForAdmin);
  const matchingIds = Array.isArray(row.matchingIds)
    ? row.matchingIds.map((value) => String(value)).filter(Boolean)
    : articles.map((article) => article.id);
  const matchingCount =
    typeof row.matchingCount === "number" ? row.matchingCount : matchingIds.length;
  const kindCount = typeof row.kindCount === "number" ? row.kindCount : matchingCount;
  const page = typeof row.page === "number" ? row.page : 0;
  const pageSize =
    typeof row.pageSize === "number" ? row.pageSize : KNOWLEDGE_ADMIN_LIST_PAGE_SIZE;
  const localeCounts = asCountMap(row.localeCounts);
  const localeOptions = Array.isArray(row.localeOptions)
    ? (row.localeOptions as KnowledgeAdminListPage["localeOptions"])
    : Object.keys(localeCounts).length > 0
      ? localeOptionsFromCounts(localeCounts)
      : buildKnowledgeLocaleFilterOptions(articles);
  const categoryCounts =
    row.categoryCounts && typeof row.categoryCounts === "object"
      ? asCountMap(row.categoryCounts)
      : categoryCountsFor(articles);
  const completeness = Array.isArray(row.completeness) && row.completeness.length > 0
    ? (row.completeness as KnowledgeAdminListPage["completeness"])
    : evaluateTranslationCompleteness(articles);

  return {
    articles,
    matchingIds,
    matchingCount,
    kindCount,
    page,
    pageSize,
    localeOptions,
    categoryCounts,
    completeness,
  };
}
