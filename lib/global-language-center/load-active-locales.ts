import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { LANGUAGE_CENTER_RPC } from "@/lib/global-language-center/core-rpc";
import {
  draftsAsMetadataLocales,
  listActiveLocaleCatalogOptions,
  listActiveLocaleIds,
  mergeLocaleRegistryOptions,
  metadataLocalesFromActiveLocaleRpc,
  metadataLocalesFromLanguageDefinitionRows,
  type ActiveLocaleCatalogOption,
} from "@/lib/global-language-center/active-locale-catalog";
import type { LocaleRegistryOptions, MetadataLocaleInput } from "@/lib/global-language-center/locale-registry";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export const CUSTOMER_ACTIVE_LANGUAGE_LIST_RPC = "list_customer_active_language_definitions";

const LANGUAGE_DEFINITION_COLUMNS =
  "locale_id, bcp47, display_name, native_name, direction, fallback_locale_id, status, customer_active, public_enabled, flag_src, flag_emoji, sort_order";

export type LoadedActiveLocales = {
  options: LocaleRegistryOptions;
  locales: ActiveLocaleCatalogOption[];
  languageIds: string[];
  source: "language_center_bundle" | "customer_active_rpc" | "durable_catalog" | "bootstrap";
};

async function loadFromBundle(supabase: SupabaseClient): Promise<MetadataLocaleInput[]> {
  const { data, error } = await supabase.rpc(LANGUAGE_CENTER_RPC.getBundle);
  if (error || !data) return [];
  return metadataLocalesFromActiveLocaleRpc(data);
}

async function loadFromCustomerRpc(supabase: SupabaseClient): Promise<MetadataLocaleInput[]> {
  const { data, error } = await supabase.rpc(CUSTOMER_ACTIVE_LANGUAGE_LIST_RPC);
  if (error || !data) return [];
  return metadataLocalesFromActiveLocaleRpc(data);
}

async function loadFromDurableCatalog(): Promise<MetadataLocaleInput[]> {
  try {
    const admin = createServiceRoleClient();
    const { data, error } = await admin
      .from("platform_language_definitions")
      .select(LANGUAGE_DEFINITION_COLUMNS)
      .eq("status", "published")
      .eq("customer_active", true)
      .order("sort_order", { ascending: true });
    if (error || !data) return [];
    return metadataLocalesFromLanguageDefinitionRows(data);
  } catch {
    return [];
  }
}

/**
 * Authoritative active locales for Studio, Knowledge Center, and marketing selectors.
 * Newly activated GLC metadata (for example de) appears here without a code list change.
 * Does not activate languages and does not invent unpublished locales.
 */
export async function loadAuthoritativeActiveLocales(
  supabase: SupabaseClient,
): Promise<LoadedActiveLocales> {
  const drafts = draftsAsMetadataLocales();
  const fromBundle = await loadFromBundle(supabase);
  if (fromBundle.length > 0) {
    const options = mergeLocaleRegistryOptions(fromBundle, drafts);
    return {
      options,
      locales: listActiveLocaleCatalogOptions(options),
      languageIds: listActiveLocaleIds(options),
      source: "language_center_bundle",
    };
  }

  const fromCustomerRpc = await loadFromCustomerRpc(supabase);
  if (fromCustomerRpc.length > 0) {
    const options = mergeLocaleRegistryOptions(fromCustomerRpc, drafts);
    return {
      options,
      locales: listActiveLocaleCatalogOptions(options),
      languageIds: listActiveLocaleIds(options),
      source: "customer_active_rpc",
    };
  }

  const fromCatalog = await loadFromDurableCatalog();
  if (fromCatalog.length > 0) {
    const options = mergeLocaleRegistryOptions(fromCatalog, drafts);
    return {
      options,
      locales: listActiveLocaleCatalogOptions(options),
      languageIds: listActiveLocaleIds(options),
      source: "durable_catalog",
    };
  }

  const options = mergeLocaleRegistryOptions(drafts);
  return {
    options,
    locales: listActiveLocaleCatalogOptions(options),
    languageIds: listActiveLocaleIds(options),
    source: "bootstrap",
  };
}
