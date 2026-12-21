import { resolvePublishedKnowledgeLocale } from "./eligibility";
import type {
  AppPublishedKnowledgeCategory,
  AppPublishedKnowledgeItem,
  AppPublishedKnowledgeList,
} from "./types";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNullableString(value: unknown): string | null {
  const text = asString(value).trim();
  return text ? text : null;
}

function parseItem(value: unknown): AppPublishedKnowledgeItem | null {
  const row = asRecord(value);
  if (!row) return null;
  const id = asString(row.id);
  const title = asString(row.title);
  if (!id || !title) return null;
  return {
    id,
    title,
    slug: asString(row.slug),
    summary: asString(row.summary),
    locale: asNullableString(row.locale),
    category_key: asNullableString(row.category_key),
    subcategory_key: asNullableString(row.subcategory_key),
    external_id: asNullableString(row.external_id),
    published_at: asNullableString(row.published_at),
    updated_at: asNullableString(row.updated_at),
    translation_missing: row.translation_missing === true,
    original_locale: asNullableString(row.original_locale) ?? asNullableString(row.locale),
  };
}

function parseCategory(value: unknown): AppPublishedKnowledgeCategory | null {
  const row = asRecord(value);
  if (!row) return null;
  const key = asString(row.key);
  if (!key) return null;
  const count = typeof row.count === "number" ? row.count : Number(row.count ?? 0);
  return { key, count: Number.isFinite(count) ? count : 0 };
}

export function parseAppPublishedKnowledgeList(value: unknown): AppPublishedKnowledgeList {
  const row = asRecord(value) ?? {};
  const items = Array.isArray(row.items)
    ? row.items.map(parseItem).filter((item): item is AppPublishedKnowledgeItem => item !== null)
    : [];
  const categories = Array.isArray(row.categories)
    ? row.categories
        .map(parseCategory)
        .filter((item): item is AppPublishedKnowledgeCategory => item !== null)
    : [];
  return {
    found: row.found === true,
    locale: asString(row.locale),
    total: typeof row.total === "number" ? row.total : items.length,
    limit: typeof row.limit === "number" ? row.limit : items.length,
    offset: typeof row.offset === "number" ? row.offset : 0,
    categories,
    items,
  };
}

export function parseAppPublishedKnowledgeArticle(value: unknown): AppPublishedKnowledgeItem | null {
  const row = asRecord(value);
  if (!row || row.found !== true) return null;
  return parseItem(row);
}

export function markPublishedKnowledgeItemLocale(
  item: AppPublishedKnowledgeItem,
  requestedLocale: string,
): AppPublishedKnowledgeItem {
  const requested =
    resolvePublishedKnowledgeLocale(requestedLocale) ?? requestedLocale.trim().toLowerCase();
  const articleLocale =
    resolvePublishedKnowledgeLocale(item.locale) ?? (item.locale ?? "").trim().toLowerCase();
  return {
    ...item,
    translation_missing:
      item.translation_missing || !articleLocale || articleLocale !== requested,
    original_locale: item.original_locale ?? item.locale,
  };
}

export function markPublishedKnowledgeListLocale(
  list: AppPublishedKnowledgeList,
  requestedLocale: string,
): AppPublishedKnowledgeList {
  return {
    ...list,
    locale: requestedLocale.trim().toLowerCase() || list.locale,
    items: list.items.map((item) => markPublishedKnowledgeItemLocale(item, requestedLocale)),
  };
}
