/**
 * Canonical module key → business display label for Platform Operations.
 * Registry-driven: known keys map once; unknown keys stay unknown (never raw snake_case as primary).
 */

import { MODULE_CATALOG } from "@/lib/platform/installation-engine";

/** Stable catalog keys used by installation_modules and health adapters. */
export const PLATFORM_MODULE_DISPLAY_KEYS = MODULE_CATALOG.map((m) => m.key);

const CATALOG_LABEL_BY_KEY: Record<string, string> = Object.fromEntries(
  MODULE_CATALOG.map((m) => [m.key, m.label]),
);

export type ModuleDisplayLabels = Record<string, string>;

/**
 * Resolve a module_key to a localized business label.
 * Prefer i18n map from the page; fall back to MODULE_CATALOG English business names;
 * unknown keys → localized unknownLabel (never show analytics_ai raw).
 */
export function resolveModuleDisplayLabel(
  moduleKey: string,
  labels: ModuleDisplayLabels | undefined,
  unknownLabel: string,
): string {
  const key = moduleKey.trim();
  if (!key) return unknownLabel;
  const fromI18n = labels?.[key]?.trim();
  if (fromI18n) return fromI18n;
  const fromCatalog = CATALOG_LABEL_BY_KEY[key];
  if (fromCatalog) return fromCatalog;
  return unknownLabel;
}

export function formatModuleKeysForDisplay(
  moduleKeys: readonly string[],
  labels: ModuleDisplayLabels | undefined,
  unknownLabel: string,
): string[] {
  return moduleKeys.map((key) => resolveModuleDisplayLabel(key, labels, unknownLabel));
}

/**
 * Build i18n label map from translator using platform.moduleCatalog.<key>.
 * Missing translations fall through to MODULE_CATALOG in resolveModuleDisplayLabel.
 */
export function buildModuleCatalogLabels(
  t: (key: string) => string,
): ModuleDisplayLabels {
  const out: ModuleDisplayLabels = {};
  for (const entry of MODULE_CATALOG) {
    const translated = t(`platform.moduleCatalog.${entry.key}`);
    if (translated && !translated.startsWith("platform.moduleCatalog.")) {
      out[entry.key] = translated;
    }
  }
  return out;
}

/** Synthetic registry entry for T05 local tests — not shipped in Production UI lists. */
export type SyntheticModuleRegistryEntry = {
  moduleKey: string;
  displayName: string;
  hasHealthAdapter: boolean;
};

export function mergeSyntheticModuleIntoCatalog(
  baseKeys: readonly string[],
  synthetic: SyntheticModuleRegistryEntry | null,
): string[] {
  if (!synthetic) return [...baseKeys];
  if (baseKeys.includes(synthetic.moduleKey)) return [...baseKeys];
  return [...baseKeys, synthetic.moduleKey];
}

export function syntheticModuleHealthState(
  entry: SyntheticModuleRegistryEntry,
): "unknown" | "configured" {
  return entry.hasHealthAdapter ? "configured" : "unknown";
}
