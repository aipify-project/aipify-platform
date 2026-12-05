/**
 * Namespace translation coverage vs English baseline (file-backed locales/).
 * Marks missing keys; does not call paid providers.
 */

import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { LOCALES, type Locale } from "@/lib/i18n/config";
import { buildSourceFingerprint } from "./translation-status";
import type { TranslationUnitRecord } from "./types";

export type LocaleCoverageRow = {
  localeId: string;
  namespace: string;
  baselineKeys: number;
  presentKeys: number;
  missingKeys: number;
  completenessPct: number;
};

export type CoverageScanResult = {
  scannedAt: string;
  baselineLocale: "en";
  rows: LocaleCoverageRow[];
  staleUnits: TranslationUnitRecord[];
  totalsByLocale: Array<{
    localeId: string;
    baselineKeys: number;
    presentKeys: number;
    missingKeys: number;
    completenessPct: number;
  }>;
};

function flattenKeys(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return prefix ? [prefix] : [];
  }
  const keys: string[] = [];
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, next));
    } else {
      keys.push(next);
    }
  }
  return keys;
}

function loadNamespaceJson(locale: string, namespace: string, localesRoot: string): Record<string, unknown> | null {
  const path = join(localesRoot, locale, `${namespace}.json`);
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function discoverNamespaces(localesRoot: string): string[] {
  const enDir = join(localesRoot, "en");
  if (!existsSync(enDir)) return [];
  return readdirSync(enDir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.replace(/\.json$/, ""))
    .sort();
}

export function scanLocaleCoverage(options?: {
  localesRoot?: string;
  locales?: readonly string[];
  namespaces?: readonly string[];
}): CoverageScanResult {
  const localesRoot = options?.localesRoot ?? join(process.cwd(), "locales");
  const locales = options?.locales ?? (LOCALES as readonly string[]);
  const namespaces = options?.namespaces ?? discoverNamespaces(localesRoot);
  const scannedAt = new Date().toISOString();
  const rows: LocaleCoverageRow[] = [];
  const staleUnits: TranslationUnitRecord[] = [];

  for (const namespace of namespaces) {
    const baseline = loadNamespaceJson("en", namespace, localesRoot);
    const baselineKeys = baseline ? flattenKeys(baseline) : [];
    const baselineSet = new Set(baselineKeys);

    for (const localeId of locales) {
      if (localeId === "en") {
        rows.push({
          localeId,
          namespace,
          baselineKeys: baselineKeys.length,
          presentKeys: baselineKeys.length,
          missingKeys: 0,
          completenessPct: 100,
        });
        continue;
      }

      const pack = loadNamespaceJson(localeId, namespace, localesRoot);
      const presentSet = new Set(pack ? flattenKeys(pack).filter((k) => baselineSet.has(k)) : []);
      const presentCount = presentSet.size;
      const missing = baselineKeys.length - presentCount;
      const completenessPct =
        baselineKeys.length === 0
          ? 100
          : Math.round((presentCount / baselineKeys.length) * 10000) / 100;

      rows.push({
        localeId,
        namespace,
        baselineKeys: baselineKeys.length,
        presentKeys: presentCount,
        missingKeys: Math.max(0, missing),
        completenessPct,
      });

      if (baseline && missing > 0) {
        const sampleMissing = baselineKeys.filter((k) => !presentSet.has(k)).slice(0, 3);
        for (const key of sampleMissing) {
          const source = buildSourceFingerprint({
            namespace,
            key,
            sourceLocaleId: "en",
            sourceVersion: "file",
            sourceText: key,
          });
          staleUnits.push({
            objectFamilyId: `${namespace}:${key}`,
            localeId,
            status: "missing",
            source,
            translatedVersion: null,
            translatedHash: null,
            locked: false,
            updatedAt: null,
          });
        }
      }
    }
  }

  const totalsByLocale = locales.map((localeId) => {
    const localeRows = rows.filter((r) => r.localeId === localeId);
    const baselineKeys = localeRows.reduce((sum, r) => sum + r.baselineKeys, 0);
    const presentKeys = localeRows.reduce((sum, r) => sum + r.presentKeys, 0);
    const missingKeys = Math.max(0, baselineKeys - presentKeys);
    const completenessPct =
      baselineKeys === 0 ? 100 : Math.round((presentKeys / baselineKeys) * 10000) / 100;
    return { localeId, baselineKeys, presentKeys, missingKeys, completenessPct };
  });

  return { scannedAt, baselineLocale: "en", rows, staleUnits, totalsByLocale };
}

export function isRegisteredLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}
