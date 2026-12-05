import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import {
  createBootstrapCategoryRegistry,
  isKnownCategoryKey,
  isKnownSubcategoryKey,
  listActiveSubcategoryKeys,
  type KnowledgeCategoryRegistry,
} from "../admin/category-registry";
import { localeAwareImportKey } from "../admin/knowledge-identity";
import type { KnowledgeCsvTable } from "./parse";
import {
  PLATFORM_KNOWLEDGE_ARTICLE_CSV_HEADERS,
  PLATFORM_KNOWLEDGE_CSV_MAX_ROWS_PER_FILE,
  PLATFORM_KNOWLEDGE_FAQ_CSV_HEADERS,
  buildImportSlug,
  containsDisallowedMarkup,
  isAllowedKnowledgeLocale,
  isSafeCanonicalUrl,
  parseAudienceKeys,
  parsePanelKeys,
  parseProductKeys,
  type PlatformKnowledgeCsvKind,
} from "./schema";

export type KnowledgeCsvRowStatus =
  | "ready"
  | "invalid"
  | "duplicate"
  | "conflict_published"
  | "example_skipped";

export type KnowledgeCsvIssue = {
  field: string;
  code: string;
};

export type KnowledgeCsvPlannedRow = {
  rowNumber: number;
  status: KnowledgeCsvRowStatus;
  externalId: string;
  locale: string;
  audiences: PlatformKompisAudience[];
  categoryKey: string;
  subcategoryKey: string;
  productKeys: string[];
  panelKeys: string[];
  title: string;
  body: string;
  canonicalUrl: string;
  sourceRef: string;
  slug: string;
  issues: KnowledgeCsvIssue[];
  isExample: boolean;
};

export type KnowledgeCsvPlanSummary = {
  ready: number;
  invalid: number;
  duplicates: number;
  conflictPublished: number;
  exampleSkipped: number;
  truncated: boolean;
};

export type KnowledgeCsvPlan = {
  kind: PlatformKnowledgeCsvKind;
  fileName: string;
  summary: KnowledgeCsvPlanSummary;
  rows: KnowledgeCsvPlannedRow[];
  missingHeaders: string[];
};

type ExistingArticleRef = {
  slug: string;
  workflowStatus: string;
  externalId?: string | null;
  locale?: string | null;
};

function headerIndex(headers: string[], name: string): number {
  const normalized = name.toLowerCase();
  return headers.findIndex((header) => header.trim().toLowerCase() === normalized);
}

function requiredHeaders(kind: PlatformKnowledgeCsvKind): readonly string[] {
  return kind === "faq"
    ? PLATFORM_KNOWLEDGE_FAQ_CSV_HEADERS
    : PLATFORM_KNOWLEDGE_ARTICLE_CSV_HEADERS;
}

export function planKnowledgeCsvImport(input: {
  kind: PlatformKnowledgeCsvKind;
  fileName: string;
  table: KnowledgeCsvTable;
  existingArticles?: readonly ExistingArticleRef[];
  /** Batch-level default audiences when row audience_keys empty — still never "all". */
  defaultAudiences?: readonly PlatformKompisAudience[];
  defaultCategoryKey?: string;
  categoryRegistry?: KnowledgeCategoryRegistry;
}): KnowledgeCsvPlan {
  const headers = input.table.headers;
  const expected = requiredHeaders(input.kind);
  const missingHeaders = expected.filter((name) => headerIndex(headers, name) < 0);
  const categoryRegistry = input.categoryRegistry ?? createBootstrapCategoryRegistry();
  const defaultCategory =
    input.defaultCategoryKey && isKnownCategoryKey(categoryRegistry, input.defaultCategoryKey)
      ? input.defaultCategoryKey
      : categoryRegistry.nodes.find((node) => !node.parentKey && !node.archived)?.key || "general";

  const existingBySlug = new Map(
    (input.existingArticles ?? []).map((article) => [article.slug, article]),
  );
  const existingByIdentity = new Map<string, ExistingArticleRef>();
  for (const article of input.existingArticles ?? []) {
    const fromSlug = article.slug.match(
      /^pkcsv-(?:faq|article)-(.+)-([a-z]{2,3}(?:-[a-z0-9]+)*)(?:-r\d+)?$/i,
    );
    const externalId = (article.externalId || fromSlug?.[1] || "").trim().toLowerCase();
    const locale = (article.locale || fromSlug?.[2] || "").trim().toLowerCase();
    if (externalId && locale) {
      existingByIdentity.set(localeAwareImportKey(externalId, locale), article);
    }
  }
  const seenKeys = new Set<string>();
  const rows: KnowledgeCsvPlannedRow[] = [];
  let truncated = false;

  const limited = input.table.rows.slice(0, PLATFORM_KNOWLEDGE_CSV_MAX_ROWS_PER_FILE);
  if (input.table.rows.length > PLATFORM_KNOWLEDGE_CSV_MAX_ROWS_PER_FILE) truncated = true;

  for (let index = 0; index < limited.length; index += 1) {
    const raw = limited[index] ?? [];
    const get = (name: string) => {
      const at = headerIndex(headers, name);
      return at >= 0 ? (raw[at] ?? "").trim() : "";
    };

    const externalId = get("external_id");
    const locale = get("locale").toLowerCase();
    const audienceRaw = get("audience_keys");
    const categoryKey = get("category_key") || input.defaultCategoryKey || "";
    const subcategoryKey = get("subcategory_key");
    const productRaw = get("product_keys");
    const panelRaw = get("panel_keys");
    const canonicalUrl = get("canonical_url");
    const sourceRef = get("source_ref");
    const title =
      input.kind === "faq" ? get("question") : get("title");
    const body = input.kind === "faq" ? get("answer") : get("body");

    const issues: KnowledgeCsvIssue[] = [];
    const isExample =
      externalId.toLowerCase().startsWith("example") ||
      sourceRef.toLowerCase() === "example" ||
      title.toLowerCase().startsWith("[example]");

    if (missingHeaders.length > 0) {
      issues.push({ field: "headers", code: "missing_required_headers" });
    }
    if (!externalId) issues.push({ field: "external_id", code: "required" });
    if (!locale) issues.push({ field: "locale", code: "required" });
    else if (!isAllowedKnowledgeLocale(locale)) {
      issues.push({ field: "locale", code: "unknown_locale" });
    }
    if (!title) {
      issues.push({
        field: input.kind === "faq" ? "question" : "title",
        code: "required",
      });
    }
    if (!body) {
      issues.push({
        field: input.kind === "faq" ? "answer" : "body",
        code: "required",
      });
    }
    if (containsDisallowedMarkup(title) || containsDisallowedMarkup(body)) {
      issues.push({ field: "content", code: "disallowed_markup" });
    }
    if (!isSafeCanonicalUrl(canonicalUrl)) {
      issues.push({ field: "canonical_url", code: "unsafe_url" });
    }

    const audiencesParsed = parseAudienceKeys(audienceRaw);
    if (audiencesParsed.unknown.length) {
      issues.push({ field: "audience_keys", code: "unknown_audience" });
    }
    let audiences = audiencesParsed.valid;
    if (audiences.length === 0 && input.defaultAudiences?.length) {
      audiences = [...input.defaultAudiences];
    }
    if (audiences.length === 0) {
      issues.push({ field: "audience_keys", code: "required_explicit" });
    }

    if (categoryKey && !isKnownCategoryKey(categoryRegistry, categoryKey)) {
      issues.push({ field: "category_key", code: "unknown_category" });
    } else if (!categoryKey) {
      issues.push({ field: "category_key", code: "required" });
    } else if (subcategoryKey) {
      const registeredChildren = listActiveSubcategoryKeys(categoryRegistry, categoryKey);
      // Free-text subcategory allowed until the parent has registered children.
      if (
        registeredChildren.length > 0 &&
        !isKnownSubcategoryKey(categoryRegistry, categoryKey, subcategoryKey)
      ) {
        issues.push({ field: "subcategory_key", code: "unknown_subcategory" });
      }
    }

    const products = parseProductKeys(productRaw);
    if (products.unknown.length) {
      issues.push({ field: "product_keys", code: "unknown_product" });
    }
    const panels = parsePanelKeys(panelRaw);
    if (panels.unknown.length) {
      issues.push({ field: "panel_keys", code: "unknown_panel" });
    }

    const slug = buildImportSlug({
      kind: input.kind,
      externalId: externalId || `row-${index + 2}`,
      locale: locale || "und",
    });
    const upsertKey = localeAwareImportKey(externalId || `row-${index + 2}`, locale || "und");
    let status: KnowledgeCsvRowStatus = issues.length ? "invalid" : "ready";

    if (isExample) {
      status = "example_skipped";
    } else if (status === "ready" && seenKeys.has(upsertKey)) {
      status = "duplicate";
      issues.push({ field: "external_id", code: "duplicate_in_batch_locale" });
    } else if (status === "ready") {
      const existing =
        existingBySlug.get(slug) || existingByIdentity.get(upsertKey) || null;
      if (existing?.workflowStatus === "published") {
        status = "conflict_published";
        issues.push({ field: "external_id", code: "published_exists_new_draft" });
      } else if (existing && existing.workflowStatus !== "archived") {
        status = "duplicate";
        issues.push({ field: "external_id", code: "draft_exists_same_locale" });
      }
    }

    if (status === "ready" || status === "conflict_published") {
      seenKeys.add(upsertKey);
    }

    rows.push({
      rowNumber: index + 2,
      status,
      externalId,
      locale,
      audiences,
      categoryKey: categoryKey || defaultCategory,
      subcategoryKey,
      productKeys: products.valid,
      panelKeys: panels.valid,
      title,
      body,
      canonicalUrl,
      sourceRef,
      slug:
        status === "conflict_published"
          ? buildImportSlug({
              kind: input.kind,
              externalId: externalId || `row-${index + 2}`,
              locale: locale || "und",
              revision: 2,
            })
          : slug,
      issues,
      isExample,
    });
  }

  const summary: KnowledgeCsvPlanSummary = {
    ready: rows.filter((row) => row.status === "ready" || row.status === "conflict_published")
      .length,
    invalid: rows.filter((row) => row.status === "invalid").length,
    duplicates: rows.filter((row) => row.status === "duplicate").length,
    conflictPublished: rows.filter((row) => row.status === "conflict_published").length,
    exampleSkipped: rows.filter((row) => row.status === "example_skipped").length,
    truncated,
  };

  return {
    kind: input.kind,
    fileName: input.fileName,
    summary,
    rows,
    missingHeaders,
  };
}

export function rowsReadyForDraftImport(
  plan: KnowledgeCsvPlan,
): KnowledgeCsvPlannedRow[] {
  return plan.rows.filter(
    (row) => row.status === "ready" || row.status === "conflict_published",
  );
}
