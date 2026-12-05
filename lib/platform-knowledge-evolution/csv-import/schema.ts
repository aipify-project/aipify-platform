import { LOCALES, isCoreLocale } from "@/lib/i18n/config";
import {
  PLATFORM_KOMPIS_AUDIENCES,
  type PlatformKompisAudience,
} from "@/lib/platform-kompis/audiences";
import {
  isKnownKompisKnowledgeVideoPanelRef,
  isKnownKompisKnowledgeVideoProductRef,
  listKompisKnowledgeVideoPanelRefs,
  listKompisKnowledgeVideoProductRefs,
} from "@/lib/platform-kompis-knowledge-video/targeting-register";
import {
  PLATFORM_KNOWLEDGE_CATEGORY_BOOTSTRAP,
  createBootstrapCategoryRegistry,
  isKnownCategoryKey,
  type KnowledgeCategoryRegistry,
} from "../admin/category-registry";

export const PLATFORM_KNOWLEDGE_CSV_SCHEMA_VERSION = "platform-knowledge-csv-v1";

/** Multi-value fields use pipe. CSV file delimiter is auto-detected as `,` or `;`. */
export const PLATFORM_KNOWLEDGE_CSV_MULTI_VALUE_DELIMITER = "|";

export const PLATFORM_KNOWLEDGE_CSV_MAX_FILES = 100;
export const PLATFORM_KNOWLEDGE_CSV_MAX_ROWS_PER_FILE = 500;
export const PLATFORM_KNOWLEDGE_CSV_MAX_BYTES_PER_FILE = 1_048_576;
export const PLATFORM_KNOWLEDGE_CSV_MAX_TOTAL_BYTES = 10_485_760;

export type PlatformKnowledgeCsvKind = "faq" | "article";

export const PLATFORM_KNOWLEDGE_FAQ_CSV_HEADERS = [
  "external_id",
  "locale",
  "audience_keys",
  "category_key",
  "subcategory_key",
  "product_keys",
  "panel_keys",
  "question",
  "answer",
  "canonical_url",
  "source_ref",
] as const;

export const PLATFORM_KNOWLEDGE_ARTICLE_CSV_HEADERS = [
  "external_id",
  "locale",
  "audience_keys",
  "category_key",
  "subcategory_key",
  "product_keys",
  "panel_keys",
  "title",
  "body",
  "canonical_url",
  "source_ref",
] as const;

/** @deprecated Use dynamic category registry — bootstrap keys only for templates. */
export const PLATFORM_KNOWLEDGE_CATEGORY_KEYS = PLATFORM_KNOWLEDGE_CATEGORY_BOOTSTRAP.filter(
  (node) => !node.parentKey,
).map((node) => node.key);

export type PlatformKnowledgeCategoryKey = string;

export function isPlatformKnowledgeCategoryKey(
  value: string,
  registry: KnowledgeCategoryRegistry = createBootstrapCategoryRegistry(),
): boolean {
  return isKnownCategoryKey(registry, value);
}

export function parseMultiValueField(raw: string): string[] {
  return raw
    .split(PLATFORM_KNOWLEDGE_CSV_MULTI_VALUE_DELIMITER)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function isAllowedKnowledgeLocale(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (isCoreLocale(normalized)) return true;
  return (LOCALES as readonly string[]).includes(normalized);
}

export function parseAudienceKeys(raw: string): {
  valid: PlatformKompisAudience[];
  unknown: string[];
} {
  const parts = parseMultiValueField(raw);
  const valid: PlatformKompisAudience[] = [];
  const unknown: string[] = [];
  for (const part of parts) {
    if ((PLATFORM_KOMPIS_AUDIENCES as readonly string[]).includes(part)) {
      valid.push(part as PlatformKompisAudience);
    } else {
      unknown.push(part);
    }
  }
  return { valid: [...new Set(valid)], unknown };
}

export function parseProductKeys(raw: string): { valid: string[]; unknown: string[] } {
  const parts = parseMultiValueField(raw);
  const valid: string[] = [];
  const unknown: string[] = [];
  for (const part of parts) {
    if (isKnownKompisKnowledgeVideoProductRef(part)) valid.push(part);
    else unknown.push(part);
  }
  return { valid: [...new Set(valid)], unknown };
}

export function parsePanelKeys(raw: string): { valid: string[]; unknown: string[] } {
  const parts = parseMultiValueField(raw);
  const valid: string[] = [];
  const unknown: string[] = [];
  for (const part of parts) {
    if (isKnownKompisKnowledgeVideoPanelRef(part)) valid.push(part);
    else unknown.push(part);
  }
  return { valid: [...new Set(valid)], unknown };
}

export function buildImportSlug(input: {
  kind: PlatformKnowledgeCsvKind;
  externalId: string;
  locale: string;
  revision?: number;
}): string {
  const base = `pkcsv-${input.kind}-${input.externalId}-${input.locale}`
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 180);
  if (input.revision && input.revision > 1) return `${base}-r${input.revision}`;
  return base;
}

export function knowledgeCsvGuidanceKeys(
  registry: KnowledgeCategoryRegistry = createBootstrapCategoryRegistry(),
): {
  audiences: readonly string[];
  categories: readonly string[];
  products: string[];
  panels: string[];
  locales: readonly string[];
  multiValueDelimiter: string;
} {
  return {
    audiences: PLATFORM_KOMPIS_AUDIENCES,
    categories: registry.nodes
      .filter((node) => !node.archived && !node.parentKey)
      .map((node) => node.key),
    products: listKompisKnowledgeVideoProductRefs(),
    panels: listKompisKnowledgeVideoPanelRefs(),
    locales: LOCALES,
    multiValueDelimiter: PLATFORM_KNOWLEDGE_CSV_MULTI_VALUE_DELIMITER,
  };
}

const UNSAFE_URL = /^(javascript|data|vbscript):/i;
const FORMULA_PREFIX = /^[=+\-@]/;

export function sanitizeCsvCellForExport(value: string): string {
  if (FORMULA_PREFIX.test(value)) return `'${value}`;
  return value;
}

export function isSafeCanonicalUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (UNSAFE_URL.test(trimmed)) return false;
  if (trimmed.startsWith("/")) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

export function containsDisallowedMarkup(value: string): boolean {
  return /<\s*(script|iframe|object|embed)\b/i.test(value);
}
