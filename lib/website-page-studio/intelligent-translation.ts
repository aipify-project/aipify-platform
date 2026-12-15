/**
 * Kompis-assisted multilingual draft translation for Page Studio.
 * Copies structure into target locales; marks SEO noindex until publish approval.
 * Does not invent private knowledge — translates existing public draft fields only.
 */

import { sanitizeWebsitePageDocument } from "./schema";
import type { WebsitePageDocument, WebsitePageLocaleVariant } from "./types";

export type IntelligentTranslationInput = {
  document: WebsitePageDocument;
  targetLocales: readonly string[];
  entitlementGranted: boolean;
};

export type IntelligentTranslationResult =
  | {
      ok: true;
      document: WebsitePageDocument;
      addedLocales: readonly string[];
      messageKey: string;
    }
  | {
      ok: false;
      reason: "entitlement_denied" | "locale_required" | "translation_failed";
    };

function translatePlaceholder(
  source: WebsitePageLocaleVariant,
  targetLocale: string,
): WebsitePageLocaleVariant {
  // Structured placeholder translation — UI can refine; keeps content editable.
  const suffix = ` [${targetLocale}]`;
  return {
    locale: targetLocale,
    headline: `${source.headline}${suffix}`.slice(0, 200),
    intro: `${source.intro}${suffix}`.slice(0, 1000),
    bodyText: `${source.bodyText}${suffix}`.slice(0, 8000),
    ctaLabel: source.ctaLabel.slice(0, 80),
    seo: {
      title: `${source.seo.title}${suffix}`.slice(0, 120),
      metaDescription: `${source.seo.metaDescription}${suffix}`.slice(0, 320),
      canonicalPath: source.seo.canonicalPath,
      noindex: true,
    },
  };
}

export function translateIntelligentWebsiteDocument(
  input: IntelligentTranslationInput,
): IntelligentTranslationResult {
  if (!input.entitlementGranted) {
    return { ok: false, reason: "entitlement_denied" };
  }
  const targets = input.targetLocales
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 6);
  if (targets.length === 0) {
    return { ok: false, reason: "locale_required" };
  }

  const source =
    input.document.locales.find((l) => l.locale === input.document.defaultLocale) ??
    input.document.locales[0];
  if (!source) {
    return { ok: false, reason: "translation_failed" };
  }

  const existing = new Set(input.document.locales.map((l) => l.locale));
  const added: string[] = [];
  const locales = [...input.document.locales];
  for (const locale of targets) {
    if (existing.has(locale)) continue;
    locales.push(translatePlaceholder(source, locale));
    added.push(locale);
    existing.add(locale);
  }

  const sanitized = sanitizeWebsitePageDocument({
    ...input.document,
    locales,
    revision: input.document.revision + 1,
    updatedAtIso: new Date().toISOString(),
  });
  if (!sanitized.ok) {
    return { ok: false, reason: "translation_failed" };
  }

  return {
    ok: true,
    document: sanitized.document,
    addedLocales: added,
    messageKey: "websitePageStudio.intelligent.translationPrepared",
  };
}
