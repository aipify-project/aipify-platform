import type { KnowledgeArticle } from "@/lib/platform-knowledge-evolution/types";
import { resolvePlatformKnowledgeContentKind } from "@/lib/platform-knowledge-evolution/admin/content-kind";
import { resolveArticleVariantLocale } from "@/lib/platform-knowledge-evolution/admin/article-locale";
import { parseKnowledgeIdentityFromSlug } from "@/lib/platform-knowledge-evolution/admin/knowledge-identity";
import {
  PLATFORM_KNOWLEDGE_ARTICLE_CSV_HEADERS,
  PLATFORM_KNOWLEDGE_CSV_MULTI_VALUE_DELIMITER,
  PLATFORM_KNOWLEDGE_CSV_OPTIONAL_HEADERS,
  PLATFORM_KNOWLEDGE_FAQ_CSV_HEADERS,
  PLATFORM_KNOWLEDGE_CSV_SCHEMA_VERSION,
  sanitizeCsvCellForExport,
  type PlatformKnowledgeCsvKind,
} from "./schema";
import { knowledgeCsvCell } from "./parse";

export const PLATFORM_KNOWLEDGE_CSV_EXPORT_METADATA_HEADERS = [
  "workflow_status",
  "ownership_scope",
] as const;

export type KnowledgeCsvExportScope = "all_matching" | "selected";

export type KnowledgeCsvExportRequest = {
  kind: PlatformKnowledgeCsvKind;
  locale?: string | null;
  categoryKey?: string | null;
  selectedIds?: readonly string[] | null;
  scope: KnowledgeCsvExportScope;
};

export type KnowledgeCsvExportResult = {
  kind: PlatformKnowledgeCsvKind;
  localeFilter: string;
  categoryFilter: string;
  scope: KnowledgeCsvExportScope;
  rowCount: number;
  fileName: string;
  csv: string;
};

function pipeValues(values: readonly string[] | undefined): string {
  return (values ?? [])
    .map((value) => value.trim())
    .filter(Boolean)
    .join(PLATFORM_KNOWLEDGE_CSV_MULTI_VALUE_DELIMITER);
}

function articleExternalId(article: KnowledgeArticle): string {
  const fromField = (article.external_id || "").trim();
  if (fromField) return fromField;
  return parseKnowledgeIdentityFromSlug(article.slug)?.externalId ?? article.id;
}

function matchesExportFilters(
  article: KnowledgeArticle,
  request: KnowledgeCsvExportRequest,
): boolean {
  if (resolvePlatformKnowledgeContentKind(article) !== request.kind) return false;
  const locale = (request.locale || "").trim().toLowerCase();
  if (locale && locale !== "all") {
    if (resolveArticleVariantLocale(article) !== locale) return false;
  }
  const category = (request.categoryKey || "").trim().toLowerCase();
  if (category && category !== "all") {
    if ((article.category_key || "").trim().toLowerCase() !== category) return false;
  }
  if (request.scope === "selected") {
    const ids = new Set((request.selectedIds ?? []).map((id) => id.trim()).filter(Boolean));
    if (!ids.size || !ids.has(article.id)) return false;
  }
  return true;
}

function buildRow(
  kind: PlatformKnowledgeCsvKind,
  article: KnowledgeArticle,
): string[] {
  const locale = resolveArticleVariantLocale(article) || "";
  const base = [
    articleExternalId(article),
    locale,
    pipeValues(article.audiences),
    article.category_key || "",
    article.subcategory_key || "",
    pipeValues(article.product_refs),
    pipeValues(article.panel_refs),
    article.title || "",
    article.summary || "",
    article.canonical_url || "",
    article.source_ref || "",
    pipeValues(article.action_keys),
    article.workflow_status || "",
    article.ownership_scope || "",
  ];
  if (kind === "faq") {
    // title/summary already map to question/answer fields in export headers order
    return base;
  }
  return base;
}

export function buildKnowledgeCsvExport(
  articles: readonly KnowledgeArticle[],
  request: KnowledgeCsvExportRequest,
): KnowledgeCsvExportResult {
  const matched = articles
    .filter((article) => matchesExportFilters(article, request))
    .sort((a, b) => {
      const left = `${articleExternalId(a)}::${resolveArticleVariantLocale(a)}`;
      const right = `${articleExternalId(b)}::${resolveArticleVariantLocale(b)}`;
      return left.localeCompare(right);
    });

  const contentHeaders =
    request.kind === "faq"
      ? PLATFORM_KNOWLEDGE_FAQ_CSV_HEADERS
      : PLATFORM_KNOWLEDGE_ARTICLE_CSV_HEADERS;
  const headers = [
    ...contentHeaders,
    ...PLATFORM_KNOWLEDGE_CSV_OPTIONAL_HEADERS,
    ...PLATFORM_KNOWLEDGE_CSV_EXPORT_METADATA_HEADERS,
  ];

  const delimiter: "," | ";" = ",";
  const lines: string[] = [
    `# Aipify Platform Knowledge CSV export (${request.kind})`,
    `# schema=${PLATFORM_KNOWLEDGE_CSV_SCHEMA_VERSION}`,
    `# Reimport creates DRAFT only. workflow_status/ownership_scope are metadata — never auto-publish.`,
    headers.map((header) => knowledgeCsvCell(header, delimiter)).join(delimiter),
  ];

  for (const article of matched) {
    const cells = buildRow(request.kind, article).map((value) =>
      knowledgeCsvCell(sanitizeCsvCellForExport(value), delimiter),
    );
    lines.push(cells.join(delimiter));
  }

  const localeFilter = (request.locale || "all").trim().toLowerCase() || "all";
  const categoryFilter =
    (request.categoryKey || "all").trim().toLowerCase() || "all";
  const date = new Date().toISOString().slice(0, 10);
  const fileName = `aipify-platform-knowledge-${request.kind}-${localeFilter}-${date}.csv`;

  return {
    kind: request.kind,
    localeFilter,
    categoryFilter,
    scope: request.scope,
    rowCount: matched.length,
    fileName,
    csv: `${lines.join("\n")}\n`,
  };
}
