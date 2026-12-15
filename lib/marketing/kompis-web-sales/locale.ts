import { kompisFamilyName } from "@/lib/brand/kompis-buddy-display";
import { resolvePublicLocale } from "@/lib/i18n/resolve-locale";
import {
  isPublicFooterEnabledLocale,
  type PublicFooterEnabledLocale,
} from "@/lib/i18n/public-locales";

/**
 * Sales-page locale policy (owner gate) — same Core public resolver as login/auth:
 * - Explicit selection / cookie preference wins.
 * - Anonymous visitors without a cookie default to English.
 * - Accept-Language / IP / geo are intentionally ignored so Nordic browsers
 *   do not auto-force Norwegian on first international visit or login.
 */
export function resolveKompisWebSalesLocale(input: {
  explicitLocale?: string | null;
  cookieLocale?: string | null;
}): PublicFooterEnabledLocale {
  const resolved = resolvePublicLocale({
    explicitLocale: input.explicitLocale,
    cookieLocale: input.cookieLocale,
  }).locale;
  return isPublicFooterEnabledLocale(resolved) ? resolved : "en";
}

/** Nordic marketing locales keep "Kompis" in helper chat copy; others use "Buddy". */
export function kompisWebSalesHelperDisplayName(
  locale: PublicFooterEnabledLocale,
): "Kompis" | "Buddy" {
  return kompisFamilyName(locale);
}
