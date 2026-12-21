import { DEFAULT_LOCALE, LOCALE_COOKIE, type Locale } from "./config";
import {
  BROWSER_LOCALE_PREFIXES,
  coerceToCustomerActiveLocale,
  isCustomerActiveLocale,
  matchCustomerActiveLocale,
  resolveCustomerActiveLocale,
  type CustomerActiveLocale,
} from "./customer-active-locale-registry";
import { isPublicFooterEnabledLocale } from "./public-locales";

export type AppLocale = CustomerActiveLocale;

export type LocaleResolutionSource =
  | "explicit"
  | "cookie"
  | "user_preference"
  | "organization_default"
  | "browser"
  | "default";

export type ResolvedLocale = {
  locale: Locale;
  appLocale: AppLocale;
  source: LocaleResolutionSource;
};

const NORDIC_BROWSER_PREFIXES = BROWSER_LOCALE_PREFIXES;

export function parseAcceptLanguageHeader(header: string | null | undefined): AppLocale | null {
  if (!header) return null;

  const tokens = header
    .split(",")
    .map((part) => part.trim().split(";")[0]?.toLowerCase())
    .filter(Boolean);

  for (const token of tokens) {
    const primary = token.split("-")[0];
    const mapped = NORDIC_BROWSER_PREFIXES[primary];
    if (mapped) return mapped;
  }

  return null;
}

/**
 * Public / auth entry locale policy (aligned with approved homepage):
 * 1) Explicit selection (`?lang=` / header) wins
 * 2) Persisted cookie wins
 * 3) English default — Accept-Language must NOT override an English homepage
 *    or force Norwegian login when the visitor never chose a language.
 */
function matchPublicEnabledLocale(value: string | null | undefined): CustomerActiveLocale | null {
  const matched = matchCustomerActiveLocale(value);
  return matched && isPublicFooterEnabledLocale(matched) ? matched : null;
}

export function resolvePublicLocale(input: {
  explicitLocale?: string | null;
  cookieLocale?: string | null;
  /** Retained for call-site compatibility; ignored for anonymous public resolution. */
  acceptLanguage?: string | null;
}): ResolvedLocale {
  const explicit = matchPublicEnabledLocale(input.explicitLocale);
  if (explicit) {
    return {
      locale: explicit,
      appLocale: explicit,
      source: "explicit",
    };
  }

  const cookie = matchPublicEnabledLocale(input.cookieLocale);
  if (cookie) {
    return {
      locale: cookie,
      appLocale: cookie,
      source: "cookie",
    };
  }

  return {
    locale: DEFAULT_LOCALE,
    appLocale: DEFAULT_LOCALE as AppLocale,
    source: "default",
  };
}

export function resolveAppUiLocale(input: {
  explicitLocale?: string | null;
  cookieLocale?: string | null;
  userPreferredLocale?: string | null;
  organizationDefaultLanguage?: string | null;
  acceptLanguage?: string | null;
}): ResolvedLocale {
  const explicit = matchCustomerActiveLocale(input.explicitLocale);
  if (explicit) {
    return { locale: explicit, appLocale: explicit, source: "explicit" };
  }

  const cookie = matchCustomerActiveLocale(input.cookieLocale);
  if (cookie) {
    return { locale: cookie, appLocale: cookie, source: "cookie" };
  }

  const userPref = coerceToCustomerActiveLocale(input.userPreferredLocale);
  if (input.userPreferredLocale && isCustomerActiveLocale(userPref)) {
    return { locale: userPref, appLocale: userPref, source: "user_preference" };
  }

  const orgDefault = coerceToCustomerActiveLocale(input.organizationDefaultLanguage);
  if (input.organizationDefaultLanguage && isCustomerActiveLocale(orgDefault)) {
    return {
      locale: orgDefault,
      appLocale: orgDefault,
      source: "organization_default",
    };
  }

  const browser = parseAcceptLanguageHeader(input.acceptLanguage);
  if (browser) {
    return { locale: browser, appLocale: browser, source: "browser" };
  }

  return {
    locale: DEFAULT_LOCALE,
    appLocale: resolveCustomerActiveLocale(DEFAULT_LOCALE),
    source: "default",
  };
}

export { LOCALE_COOKIE };
