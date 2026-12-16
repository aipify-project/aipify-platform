/**
 * Knowledge Center language options — Global Language Center single source of truth.
 * Consumes bootstrap LOCALES + process-local / durable metadata drafts.
 * Does not create a parallel language registry.
 */

import { LOCALES } from "@/lib/i18n/config";
import { listDraftLocales } from "@/lib/global-language-center/draft-store";
import {
  getGlobalLocaleDefinitions,
  type LocaleRegistryOptions,
  type MetadataLocaleInput,
} from "@/lib/global-language-center/locale-registry";
import type { LocaleRegistryRow } from "@/lib/global-language-center/types";
import { TRANSLATION_ADAPTER_POLICY } from "@/lib/global-language-center/translation-adapter";

export type KnowledgeLocaleTranslationReadiness =
  | "ready"
  | "provider_unsupported"
  | "inactive";

export type KnowledgeActiveLocaleOption = {
  id: string;
  displayName: string;
  nativeName: string;
  nativeNameUpper: string;
  flagSrc: string | null;
  flagEmoji: string | null;
  status: string;
  customerActive: boolean;
  /** True when the locale may be chosen for new translation targets. */
  selectableForTranslation: boolean;
  translationReadiness: KnowledgeLocaleTranslationReadiness;
  sortOrder: number;
};

function draftsAsMetadata(): MetadataLocaleInput[] {
  return listDraftLocales().map((draft) => ({
    id: draft.id,
    bcp47: draft.bcp47,
    displayName: draft.displayName,
    nativeName: draft.nativeName,
    direction: draft.direction,
    fallbackLocaleId: draft.fallbackLocaleId,
    status: draft.status,
    customerActive: draft.customerActive,
    publicEnabled: draft.publicEnabled,
    flagSrc: draft.flagSrc,
    flagEmoji: draft.flagEmoji,
    sortOrder: draft.sortOrder,
  }));
}

function withDraftMetadata(options?: LocaleRegistryOptions): LocaleRegistryOptions {
  const fromDrafts = draftsAsMetadata();
  return {
    ...options,
    metadataLocales: [...(options?.metadataLocales ?? []), ...fromDrafts],
  };
}

function translationReadinessFor(row: LocaleRegistryRow): KnowledgeLocaleTranslationReadiness {
  if (row.status !== "published" || !row.customerActive) return "inactive";
  // Provider currently routes through Aipify Intelligence for bootstrap locales.
  // Metadata locales remain visible with an honest unsupported state until YES.
  const bootstrap = (LOCALES as readonly string[]).includes(row.id);
  if (!bootstrap) return "provider_unsupported";
  if (!TRANSLATION_ADAPTER_POLICY.paidCallsAllowed) {
    // Planning/preview still allowed; paid execution gated separately.
    return "ready";
  }
  return "ready";
}

/**
 * Active Knowledge Center languages (filters, stats, editors).
 * Published + customerActive from Global Language Center — including newly activated metadata.
 */
export function listKnowledgeActiveLocales(
  options?: LocaleRegistryOptions,
): KnowledgeActiveLocaleOption[] {
  const rows = getGlobalLocaleDefinitions(withDraftMetadata(options)).filter(
    (row) => row.status === "published" && row.customerActive,
  );
  return rows.map((row) => {
    const readiness = translationReadinessFor(row);
    return {
      id: row.id,
      displayName: row.displayName,
      nativeName: row.nativeName,
      nativeNameUpper: row.nativeNameUppercase,
      flagSrc: row.flagSrc,
      flagEmoji: row.flagEmoji,
      status: row.status,
      customerActive: row.customerActive,
      selectableForTranslation: readiness === "ready" || readiness === "provider_unsupported",
      translationReadiness: readiness,
      sortOrder: row.sortOrder,
    };
  });
}

/** Locale ids for FAQ create / missing-translation calculations. */
export function listKnowledgeActiveLocaleIds(
  options?: LocaleRegistryOptions,
): readonly string[] {
  return listKnowledgeActiveLocales(options).map((row) => row.id);
}

/**
 * Translation targets for Translate with Kompis — excludes source language.
 * Inactive languages are omitted; unsupported providers remain listed with readiness.
 */
export function listKnowledgeTranslationTargetLocales(
  sourceLocale: string,
  options?: LocaleRegistryOptions,
): KnowledgeActiveLocaleOption[] {
  const source = sourceLocale.trim().toLowerCase();
  return listKnowledgeActiveLocales(options).filter((row) => row.id !== source);
}
