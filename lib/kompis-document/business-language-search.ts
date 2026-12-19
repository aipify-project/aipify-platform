/**
 * Searchable business-language selection.
 * Options come from mergeBusinessLanguageOptions (GLC + extended + tenant custom) —
 * not a fixed UI whitelist. Provider support is surfaced honestly.
 */

import type { BusinessLanguageOption } from "./business-languages";
import { isValidBusinessLanguageTag } from "./business-languages";

export function searchBusinessLanguageOptions(
  options: readonly BusinessLanguageOption[],
  query: string,
  limit = 40,
): BusinessLanguageOption[] {
  const q = query.trim().toLowerCase();
  const capped = Math.max(1, Math.min(limit, 200));
  if (!q) return options.slice(0, capped);
  return options
    .filter((row) => {
      const hay = [
        row.id,
        row.bcp47,
        row.displayName,
        row.nativeName,
        row.direction,
        row.source,
        row.providerSupport,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    })
    .slice(0, capped);
}

/** Persist selection contract — durable store is seller-commission-terms locales + GLC drafts. */
export type TenantBusinessLanguageSelection = {
  sourceLocale: string;
  selectedLocales: string[];
  /** Locales outside the current GLC customer-active set (still allowed for documents). */
  extendedLocales: string[];
};

export function normalizeTenantBusinessLanguageSelection(input: {
  sourceLocale: string;
  selectedLocales: readonly string[];
  glcActiveIds?: readonly string[];
}):
  | ({ ok: true } & TenantBusinessLanguageSelection)
  | { ok: false; error: string } {
  const source = input.sourceLocale.trim();
  if (!isValidBusinessLanguageTag(source)) {
    return { ok: false, error: "invalid_source_locale" };
  }
  const seen = new Set<string>();
  const selected: string[] = [];
  for (const raw of input.selectedLocales) {
    const id = raw.trim();
    if (!id || seen.has(id)) continue;
    if (!isValidBusinessLanguageTag(id)) continue;
    seen.add(id);
    selected.push(id);
  }
  if (!seen.has(source)) {
    selected.unshift(source);
  }
  const glc = new Set((input.glcActiveIds ?? []).map((id) => id.trim()).filter(Boolean));
  const extendedLocales = selected.filter((id) => glc.size > 0 && !glc.has(id));
  return {
    ok: true,
    sourceLocale: source,
    selectedLocales: selected,
    extendedLocales,
  };
}
