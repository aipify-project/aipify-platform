import { LOCALES, isCoreLocale } from "@/lib/i18n/config";
import { listKnowledgeActiveLocaleIds } from "@/lib/platform-knowledge-evolution/admin/knowledge-locale-registry";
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
import { isKnownKompisActionKey } from "@/lib/kompis-navigation/enrichment";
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
/** Hard session ceiling — never silently truncate; over-capacity hard-fails the file. */
export const PLATFORM_KNOWLEDGE_CSV_MAX_ROWS_PER_SESSION = 10_000;
/** @deprecated Prefer PLATFORM_KNOWLEDGE_CSV_MAX_ROWS_PER_SESSION — same value. */
export const PLATFORM_KNOWLEDGE_CSV_MAX_ROWS_PER_FILE =
  PLATFORM_KNOWLEDGE_CSV_MAX_ROWS_PER_SESSION;
/** Bounded import/write batch size to avoid request timeouts. */
export const PLATFORM_KNOWLEDGE_CSV_IMPORT_BATCH_SIZE = 100;
/** How many diagnostic rows to return in compact preview responses. */
export const PLATFORM_KNOWLEDGE_CSV_PREVIEW_ROW_SAMPLE = 100;
export const PLATFORM_KNOWLEDGE_CSV_MAX_BYTES_PER_FILE = 20_971_520;
export const PLATFORM_KNOWLEDGE_CSV_MAX_TOTAL_BYTES = 52_428_800;

export type PlatformKnowledgeCsvKind = "faq" | "article";

/**
 * Required headers remain stable for previously imported CSVs.
 * Optional `action_keys` may appear after `source_ref` (pipe-delimited registry keys).
 * `canonical_url` = source/reference path or URL — not an executable destination.
 * `action_keys` = verified navigation destinations from Core registry.
 */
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

/** Optional extended header — never required for validation of legacy files. */
export const PLATFORM_KNOWLEDGE_CSV_OPTIONAL_HEADERS = ["action_keys"] as const;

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
  if (!normalized) return false;
  // Dynamic Global Language Center active set (includes newly activated languages).
  if (listKnowledgeActiveLocaleIds().includes(normalized)) return true;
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

export function parseActionKeys(raw: string): { valid: string[]; unknown: string[] } {
  const parts = parseMultiValueField(raw);
  const valid: string[] = [];
  const unknown: string[] = [];
  for (const part of parts) {
    if (isKnownKompisActionKey(part)) valid.push(part);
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
