import type { SupabaseClient } from "@supabase/supabase-js";
import { LANGUAGE_CENTER_RPC } from "@/lib/global-language-center/core-rpc";
import type { MetadataLocaleInput } from "@/lib/global-language-center/locale-registry";
import type { LanguageLifecycleStatus, TextDirection } from "@/lib/global-language-center/types";

function asStatus(value: unknown): LanguageLifecycleStatus | undefined {
  return typeof value === "string" ? (value as LanguageLifecycleStatus) : undefined;
}

function asDirection(value: unknown): TextDirection | undefined {
  return value === "rtl" || value === "ltr" ? value : undefined;
}

export function metadataLocalesFromLanguageCenterBundle(
  bundle: unknown,
): MetadataLocaleInput[] {
  if (!bundle || typeof bundle !== "object") return [];
  const languages = (bundle as { languages?: unknown }).languages;
  if (!Array.isArray(languages)) return [];
  const rows: MetadataLocaleInput[] = [];
  for (const raw of languages) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    const id = String(row.locale_id ?? row.id ?? "")
      .trim()
      .toLowerCase();
    const displayName = String(row.display_name ?? row.displayName ?? "").trim();
    if (!id || !displayName) continue;
    rows.push({
      id,
      bcp47: typeof row.bcp47 === "string" ? row.bcp47 : id,
      displayName,
      nativeName: typeof row.native_name === "string" ? row.native_name : displayName,
      direction: asDirection(row.direction),
      fallbackLocaleId:
        typeof row.fallback_locale_id === "string" ? row.fallback_locale_id : undefined,
      status: asStatus(row.status),
      customerActive: row.customer_active === true,
      publicEnabled: row.public_enabled === true,
      flagSrc: typeof row.flag_src === "string" ? row.flag_src : null,
      flagEmoji: typeof row.flag_emoji === "string" ? row.flag_emoji : null,
      sortOrder: typeof row.sort_order === "number" ? row.sort_order : undefined,
    });
  }
  return rows;
}

export async function loadKnowledgeLocaleRegistryOptions(
  supabase: SupabaseClient,
): Promise<{ metadataLocales: MetadataLocaleInput[] }> {
  const { data, error } = await supabase.rpc(LANGUAGE_CENTER_RPC.getBundle);
  if (error || !data) return { metadataLocales: [] };
  return { metadataLocales: metadataLocalesFromLanguageCenterBundle(data) };
}
