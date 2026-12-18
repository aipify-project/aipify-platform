/**
 * Tenant business / document content languages.
 * Independent of Aipify UI locale and of GLC customer-active UI sets.
 * GLC active languages are suggested defaults — never a whitelist.
 */

export type BusinessLanguageOption = {
  id: string;
  bcp47: string;
  displayName: string;
  nativeName: string;
  direction: "ltr" | "rtl";
  /** suggested_from_glc | extended_catalog | tenant_custom */
  source: "suggested_from_glc" | "extended_catalog" | "tenant_custom";
  providerSupport: "ready" | "unsupported" | "unknown";
};

/** Extended business languages beyond typical GLC UI bootstrap (not a closed whitelist). */
export const EXTENDED_BUSINESS_LANGUAGE_CATALOG: readonly BusinessLanguageOption[] = [
  { id: "pt-BR", bcp47: "pt-BR", displayName: "Portuguese (Brazil)", nativeName: "Português (Brasil)", direction: "ltr", source: "extended_catalog", providerSupport: "unknown" },
  { id: "ja", bcp47: "ja-JP", displayName: "Japanese", nativeName: "日本語", direction: "ltr", source: "extended_catalog", providerSupport: "unknown" },
  { id: "th", bcp47: "th-TH", displayName: "Thai", nativeName: "ไทย", direction: "ltr", source: "extended_catalog", providerSupport: "unknown" },
  { id: "ar", bcp47: "ar", displayName: "Arabic", nativeName: "العربية", direction: "rtl", source: "extended_catalog", providerSupport: "unknown" },
  { id: "hi", bcp47: "hi-IN", displayName: "Hindi", nativeName: "हिन्दी", direction: "ltr", source: "extended_catalog", providerSupport: "unknown" },
  { id: "zh-Hans", bcp47: "zh-Hans", displayName: "Chinese (Simplified)", nativeName: "简体中文", direction: "ltr", source: "extended_catalog", providerSupport: "unknown" },
  { id: "zh-Hant", bcp47: "zh-Hant", displayName: "Chinese (Traditional)", nativeName: "繁體中文", direction: "ltr", source: "extended_catalog", providerSupport: "unknown" },
] as const;

const BCP47_RE =
  /^[A-Za-z]{2,3}(-[A-Za-z]{4})?(-[A-Za-z]{2}|-[0-9]{3})?(-[A-Za-z0-9]{5,8}|-[0-9][A-Za-z0-9]{3})*$/;

export function isValidBusinessLanguageTag(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 35) return false;
  return BCP47_RE.test(trimmed);
}

export function mergeBusinessLanguageOptions(input: {
  glcSuggested: readonly {
    id: string;
    bcp47?: string;
    displayName?: string;
    nativeName?: string;
    direction?: "ltr" | "rtl";
  }[];
  tenantCustom?: readonly BusinessLanguageOption[];
  includeExtendedCatalog?: boolean;
}): BusinessLanguageOption[] {
  const byId = new Map<string, BusinessLanguageOption>();

  for (const row of input.glcSuggested) {
    const id = row.id.trim();
    if (!id) continue;
    byId.set(id, {
      id,
      bcp47: row.bcp47 || id,
      displayName: row.displayName || id,
      nativeName: row.nativeName || row.displayName || id,
      direction: row.direction === "rtl" ? "rtl" : "ltr",
      source: "suggested_from_glc",
      providerSupport: "ready",
    });
  }

  if (input.includeExtendedCatalog !== false) {
    for (const row of EXTENDED_BUSINESS_LANGUAGE_CATALOG) {
      if (!byId.has(row.id)) byId.set(row.id, row);
    }
  }

  for (const row of input.tenantCustom ?? []) {
    if (!isValidBusinessLanguageTag(row.id) && !isValidBusinessLanguageTag(row.bcp47)) continue;
    byId.set(row.id, { ...row, source: "tenant_custom" });
  }

  return [...byId.values()].sort((a, b) =>
    a.nativeName.localeCompare(b.nativeName, "en"),
  );
}
