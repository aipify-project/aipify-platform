/**
 * Resolve orthogonal language dimensions without conflating UI / content / recipient / market.
 */

import { DEFAULT_LOCALE } from "@/lib/i18n/config";
import { resolveGlobalLocaleDefinition } from "./locale-registry";
import { resolveMarketByUrlPrefix, type MarketRegistryOptions } from "./market-registry";
import type { LanguageDimension } from "./types";
import type { LocaleRegistryOptions } from "./locale-registry";

export type DimensionResolutionInput = {
  /** Operator / end-user UI chrome locale. */
  uiLocale?: string | null;
  /** Content / knowledge / FAQ language for the object being shown. */
  contentLanguage?: string | null;
  /** Explicit recipient preference for email / support replies. Never default to sender UI. */
  recipientLanguage?: string | null;
  /** Market URL prefix or market id. */
  marketIdOrPrefix?: string | null;
  localeOptions?: LocaleRegistryOptions;
  marketOptions?: MarketRegistryOptions;
};

export type DimensionResolution = {
  uiLocaleId: string;
  contentLanguageId: string;
  recipientLanguageId: string;
  marketId: string | null;
  marketUrlPrefix: string | null;
  notes: string[];
};

export function resolveLanguageDimensions(
  input: DimensionResolutionInput = {},
): DimensionResolution {
  const notes: string[] = [];
  const ui =
    resolveGlobalLocaleDefinition(input.uiLocale, input.localeOptions)?.id ?? DEFAULT_LOCALE;

  const content =
    resolveGlobalLocaleDefinition(input.contentLanguage, input.localeOptions)?.id ?? ui;
  if (!input.contentLanguage) {
    notes.push("content_language_defaulted_to_ui_locale");
  }

  let recipient: string;
  if (input.recipientLanguage) {
    recipient =
      resolveGlobalLocaleDefinition(input.recipientLanguage, input.localeOptions)?.id ??
      DEFAULT_LOCALE;
  } else {
    recipient = DEFAULT_LOCALE;
    notes.push("recipient_language_requires_explicit_preference_defaulted_to_en");
  }

  if (input.uiLocale && recipient === ui && !input.recipientLanguage) {
    notes.push("sender_ui_locale_must_not_drive_recipient_language");
  }

  const market = resolveMarketByUrlPrefix(input.marketIdOrPrefix, input.marketOptions);

  return {
    uiLocaleId: ui,
    contentLanguageId: content,
    recipientLanguageId: recipient,
    marketId: market?.id ?? null,
    marketUrlPrefix: market?.urlPrefix ?? null,
    notes,
  };
}

export function describeLanguageDimension(dimension: LanguageDimension): string {
  switch (dimension) {
    case "ui_locale":
      return "Operator or end-user interface chrome language";
    case "content_language":
      return "Language of a knowledge / FAQ / page object";
    case "recipient_language":
      return "Explicit recipient preference for email and support replies";
    case "market":
      return "Public market / country surface with URL prefix and commercial metadata";
    default:
      return dimension;
  }
}
