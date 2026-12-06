/**
 * Detect English phrase leftovers in non-English locale packs for customer-facing commercial surfaces.
 * File-backed only — no invented scores. Safe for CI governance checks.
 */

import type { LanguageSurfaceDefinition } from "./surface-registry";

function nodeFs(): typeof import("node:fs") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("node:fs") as typeof import("node:fs");
}

function nodePath(): typeof import("node:path") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("node:path") as typeof import("node:path");
}

/** High-signal English UI phrases that should not appear in localized commercial copy. */
export const ENGLISH_LEAK_PATTERNS: readonly RegExp[] = [
  /\bGet started\b/i,
  /\bLearn more\b/i,
  /\bContact sales\b/i,
  /\bper month\b/i,
  /\/month\b/i,
  /\bStart free\b/i,
  /\bTalk to sales\b/i,
  /\bSales per seller\b/i,
  /\bChoose plan\b/i,
  /\bView [Pp]ricing\b/i,
  /\bBook a [Dd]emo\b/i,
  /\bContinue with\b/i,
  /\bSelected package:\b/i,
  /\brenewing answers per month\b/i,
  /\bContinue working\b/i,
];

export type EnglishLeakHit = {
  localeId: string;
  namespace: string;
  path: string;
  sample: string;
  surfaceId: string;
};

function flattenStringEntries(
  value: unknown,
  prefix = "",
): Array<{ path: string; text: string }> {
  if (typeof value === "string") {
    return prefix ? [{ path: prefix, text: value }] : [];
  }
  if (Array.isArray(value)) {
    const out: Array<{ path: string; text: string }> = [];
    value.forEach((item, index) => {
      out.push(...flattenStringEntries(item, `${prefix}[${index}]`));
    });
    return out;
  }
  if (value && typeof value === "object") {
    const out: Array<{ path: string; text: string }> = [];
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      const next = prefix ? `${prefix}.${key}` : key;
      out.push(...flattenStringEntries(child, next));
    }
    return out;
  }
  return [];
}

function pathMatchesPrefixes(path: string, prefixes: readonly string[]): boolean {
  if (prefixes.length === 0) return true;
  return prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}.`) || path.startsWith(`${prefix}[`));
}

function loadJson(path: string): unknown | null {
  const { existsSync, readFileSync } = nodeFs();
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as unknown;
  } catch {
    return null;
  }
}

export function scanEnglishLeaks(options: {
  localesRoot?: string;
  locales: readonly string[];
  surfaces: readonly LanguageSurfaceDefinition[];
  patterns?: readonly RegExp[];
}): { scannedAt: string; hits: EnglishLeakHit[]; hitCount: number } {
  const { join } = nodePath();
  const localesRoot = options.localesRoot ?? join(process.cwd(), "locales");
  const patterns = options.patterns ?? ENGLISH_LEAK_PATTERNS;
  const hits: EnglishLeakHit[] = [];
  const scannedAt = new Date().toISOString();

  for (const localeId of options.locales) {
    if (localeId === "en") continue;
    for (const surface of options.surfaces) {
      if (!surface.customerFacing) continue;
      for (const namespace of surface.namespaces) {
        if (namespace !== "marketing" && surface.marketingPathPrefixes.length > 0) {
          // Prefix filters only apply to marketing.json commercial paths.
        }
        const filePath = join(localesRoot, localeId, `${namespace}.json`);
        const pack = loadJson(filePath);
        if (!pack) continue;
        for (const entry of flattenStringEntries(pack)) {
          if (namespace === "marketing" && surface.marketingPathPrefixes.length > 0) {
            if (!pathMatchesPrefixes(entry.path, surface.marketingPathPrefixes)) continue;
          } else if (namespace !== "marketing" && surface.marketingPathPrefixes.length > 0) {
            continue;
          }
          if (!patterns.some((re) => re.test(entry.text))) continue;
          hits.push({
            localeId,
            namespace,
            path: entry.path,
            sample: entry.text.slice(0, 160),
            surfaceId: surface.id,
          });
        }
      }
    }
  }

  return { scannedAt, hits, hitCount: hits.length };
}
