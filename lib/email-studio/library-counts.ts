/**
 * Library language counts — one count per accessible template+locale identity.
 * Distinguishes catalog availability from version rows (draft/active).
 */

import { listMerchantProgramEmailTemplates } from "@/lib/sales-partner-commercial-product/email-templates";
import { CUSTOMER_ACTIVE_LOCALE_ORDER } from "@/lib/i18n/customer-active-locale-registry";

export type EmailStudioLocaleCountRow = {
  localeId: string;
  /** Templates that have a default subject string for this locale. */
  catalogAvailable: number;
  /** Missing translation vs English baseline subject. */
  missingTranslation: number;
};

export type EmailStudioLibraryCountSummary = {
  allLocalesLabelKey: "allLanguages";
  /** Sum of catalogAvailable across locales — not unique templates. */
  totalVariantSlots: number;
  /** Unique merchant templates (identity). */
  uniqueTemplates: number;
  byLocale: EmailStudioLocaleCountRow[];
};

/**
 * Count scope: each merchant template × active locale once based on whether
 * the registry provides a non-empty defaultSubject for that locale.
 * Does not double-count draft/active version rows.
 */
export function buildEmailStudioLibraryLocaleCounts(
  locales: readonly string[] = CUSTOMER_ACTIVE_LOCALE_ORDER,
): EmailStudioLibraryCountSummary {
  const templates = listMerchantProgramEmailTemplates();
  const byLocale: EmailStudioLocaleCountRow[] = locales.map((localeId) => {
    let catalogAvailable = 0;
    let missingTranslation = 0;
    for (const row of templates) {
      const en = (row.defaultSubject.en ?? "").trim();
      const local = (row.defaultSubject[localeId] ?? "").trim();
      if (local) catalogAvailable += 1;
      else if (en && localeId !== "en") missingTranslation += 1;
    }
    return { localeId, catalogAvailable, missingTranslation };
  });

  return {
    allLocalesLabelKey: "allLanguages",
    totalVariantSlots: byLocale.reduce((sum, r) => sum + r.catalogAvailable, 0),
    uniqueTemplates: templates.length,
    byLocale,
  };
}

export function filterTemplatesByLocaleAvailability(
  localeId: string | "all",
  templates = listMerchantProgramEmailTemplates(),
) {
  if (localeId === "all") return templates;
  return templates.filter((row) => Boolean((row.defaultSubject[localeId] ?? "").trim()));
}
