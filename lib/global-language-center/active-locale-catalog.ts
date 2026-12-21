/**
 * Client-safe helpers for Global Language Center active locale catalogs.
 * Durable loading lives in load-active-locales.ts (server-only).
 */

import { listDraftLocales } from "@/lib/global-language-center/draft-store";
import {
  listCustomerActiveGlobalLocales,
  type LocaleRegistryOptions,
  type MetadataLocaleInput,
} from "@/lib/global-language-center/locale-registry";
import { metadataLocalesFromLanguageCenterBundle } from "@/lib/platform-knowledge-evolution/admin/glc-locales";
import type { LanguageLifecycleStatus, TextDirection } from "@/lib/global-language-center/types";

export type ActiveLocaleCatalogOption = {
  id: string;
  bcp47: string;
  displayName: string;
  nativeName: string;
  flagSrc: string | null;
  flagEmoji: string | null;
  sortOrder: number;
};

function asStatus(value: unknown): LanguageLifecycleStatus | undefined {
  return typeof value === "string" ? (value as LanguageLifecycleStatus) : undefined;
}

function asDirection(value: unknown): TextDirection | undefined {
  return value === "rtl" || value === "ltr" ? value : undefined;
}

export function metadataLocalesFromLanguageDefinitionRows(
  rows: unknown,
): MetadataLocaleInput[] {
  if (!Array.isArray(rows)) return [];
  return metadataLocalesFromLanguageCenterBundle({ languages: rows });
}

export function metadataLocalesFromActiveLocaleRpc(payload: unknown): MetadataLocaleInput[] {
  if (!payload || typeof payload !== "object") return [];
  const record = payload as Record<string, unknown>;
  if (Array.isArray(record.languages)) {
    return metadataLocalesFromLanguageCenterBundle(payload);
  }
  if (Array.isArray(payload)) {
    return metadataLocalesFromLanguageDefinitionRows(payload);
  }
  return [];
}

export function draftsAsMetadataLocales(): MetadataLocaleInput[] {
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

export function mergeLocaleRegistryOptions(
  ...groups: Array<MetadataLocaleInput[] | undefined>
): LocaleRegistryOptions {
  const merged: MetadataLocaleInput[] = [];
  const seen = new Set<string>();
  for (const group of groups) {
    for (const row of group ?? []) {
      const id = row.id.trim().toLowerCase();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      merged.push({ ...row, id });
    }
  }
  return { metadataLocales: merged };
}

export function listActiveLocaleCatalogOptions(
  options?: LocaleRegistryOptions,
): ActiveLocaleCatalogOption[] {
  return listCustomerActiveGlobalLocales(options).map((row) => ({
    id: row.id,
    bcp47: row.bcp47,
    displayName: row.displayName,
    nativeName: row.nativeName,
    flagSrc: row.flagSrc,
    flagEmoji: row.flagEmoji,
    sortOrder: row.sortOrder,
  }));
}

export function listActiveLocaleIds(options?: LocaleRegistryOptions): string[] {
  return listActiveLocaleCatalogOptions(options).map((row) => row.id);
}

/** Durable GLC sources only. Bootstrap fallback is not dynamic language control. */
export function isDynamicActiveLocaleCatalogSource(
  source: string | null | undefined,
): boolean {
  return (
    source === "language_center_bundle" ||
    source === "customer_active_rpc" ||
    source === "durable_catalog"
  );
}

export function parseLanguageDefinitionRow(raw: unknown): MetadataLocaleInput | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = String(row.locale_id ?? row.id ?? "")
    .trim()
    .toLowerCase();
  const displayName = String(row.display_name ?? row.displayName ?? "").trim();
  if (!id || !displayName) return null;
  return {
    id,
    bcp47: typeof row.bcp47 === "string" ? row.bcp47 : id,
    displayName,
    nativeName: typeof row.native_name === "string" ? row.native_name : displayName,
    direction: asDirection(row.direction),
    fallbackLocaleId:
      typeof row.fallback_locale_id === "string" ? row.fallback_locale_id : undefined,
    status: asStatus(row.status),
    customerActive: row.customer_active === true || row.customerActive === true,
    publicEnabled: row.public_enabled === true || row.publicEnabled === true,
    flagSrc: typeof row.flag_src === "string" ? row.flag_src : null,
    flagEmoji: typeof row.flag_emoji === "string" ? row.flag_emoji : null,
    sortOrder: typeof row.sort_order === "number" ? row.sort_order : undefined,
  };
}
