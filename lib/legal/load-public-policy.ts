import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/config";
import { loadRootNamespace } from "@/lib/i18n/load-namespace";
import { mergeDictionary } from "@/lib/i18n/merge-dictionary";
import type { Dictionary } from "@/lib/i18n/translate";
import {
  parsePublicLegalDocument,
  type PublicLegalDocumentId,
  type PublicLegalDocumentView,
} from "./public-policy";

export async function loadPublicLegalDictionary(locale: Locale): Promise<Dictionary> {
  const localized = await loadRootNamespace(locale, "legal-public");
  if (locale === DEFAULT_LOCALE) return localized;
  const fallback = await loadRootNamespace(DEFAULT_LOCALE, "legal-public");
  return mergeDictionary(fallback, localized);
}

export async function loadPublicLegalDocument(
  locale: Locale,
  id: PublicLegalDocumentId,
): Promise<PublicLegalDocumentView> {
  const dict = await loadPublicLegalDictionary(locale);
  return parsePublicLegalDocument(dict, id);
}
