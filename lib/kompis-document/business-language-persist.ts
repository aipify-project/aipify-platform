/**
 * Persist tenant-selected business / document languages using shared Core surfaces:
 * - seller commission terms draft locales (per-locale versioned documents)
 * - GLC draft-store upsert for extended tags (process-local until durable locale YES)
 *
 * Customer business languages remain independent of Aipify UI locales.
 */

import { upsertDraftLocale } from "@/lib/global-language-center/draft-store";
import {
  isValidBusinessLanguageTag,
  type BusinessLanguageOption,
} from "./business-languages";
import {
  normalizeTenantBusinessLanguageSelection,
  type TenantBusinessLanguageSelection,
} from "./business-language-search";

export type PersistTenantBusinessLanguagesResult = {
  selection: TenantBusinessLanguageSelection;
  draftLocalesUpserted: string[];
  /** Locales that should be saved as commission-terms draft versions via existing Core RPC. */
  documentLocalesToEnsure: string[];
};

export function persistTenantBusinessLanguageSelection(input: {
  sourceLocale: string;
  selectedLocales: readonly string[];
  glcActiveIds?: readonly string[];
  catalog?: readonly BusinessLanguageOption[];
  actor?: string;
}): PersistTenantBusinessLanguagesResult | { ok: false; error: string } {
  const normalized = normalizeTenantBusinessLanguageSelection({
    sourceLocale: input.sourceLocale,
    selectedLocales: input.selectedLocales,
    glcActiveIds: input.glcActiveIds,
  });
  if ("ok" in normalized && normalized.ok === false) {
    return normalized;
  }
  const selection = normalized as TenantBusinessLanguageSelection;
  const byId = new Map((input.catalog ?? []).map((row) => [row.id, row]));
  const draftLocalesUpserted: string[] = [];

  for (const id of selection.selectedLocales) {
    if (!isValidBusinessLanguageTag(id)) continue;
    const option = byId.get(id);
    const upsert = upsertDraftLocale(
      {
        id,
        bcp47: option?.bcp47 ?? id,
        displayName: option?.displayName ?? id,
        nativeName: option?.nativeName ?? option?.displayName ?? id,
        direction: option?.direction === "rtl" ? "rtl" : "ltr",
        status: "draft",
        customerActive: false,
        publicEnabled: false,
      },
      input.actor ?? "app_tenant",
    );
    if (upsert.ok) draftLocalesUpserted.push(id);
  }

  return {
    selection,
    draftLocalesUpserted,
    documentLocalesToEnsure: selection.selectedLocales,
  };
}
