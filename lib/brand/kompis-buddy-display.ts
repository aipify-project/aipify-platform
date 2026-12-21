/**
 * Kompis / Buddy display-name contract (user-facing only).
 *
 * Family product names are Kompis Web and Kompis Bedrift in every locale.
 * Companion helper name: Nordic locales use Kompis; other locales use Buddy.
 * Website install naming stays locale-aware: Website Kompis / Website Buddy.
 *
 * Technical IDs, routes, SKUs, RPC names, and JSON keys stay unchanged.
 */

export const NORDIC_KOMPIS_LOCALES = ["no", "sv", "da"] as const;

export type NordicKompisLocale = (typeof NORDIC_KOMPIS_LOCALES)[number];

export type KompisBuddyFamilyName = "Kompis" | "Buddy";

export type KompisBuddyProductKey =
  | "kompis_web"
  | "kompis_bedrift"
  | "website_kompis"
  | "family";

export function isNordicKompisLocale(locale: string | null | undefined): boolean {
  const code = (locale ?? "").trim().toLowerCase().slice(0, 2);
  return (NORDIC_KOMPIS_LOCALES as readonly string[]).includes(code);
}

/** Family helper name used in chat/demo copy and short labels. */
export function kompisFamilyName(locale: string | null | undefined): KompisBuddyFamilyName {
  return isNordicKompisLocale(locale) ? "Kompis" : "Buddy";
}

/**
 * Locale-aware product display names.
 * Internal product keys (`kompis_web`, `website_kompis`, …) never change.
 */
export function kompisProductDisplayName(
  product: KompisBuddyProductKey,
  locale: string | null | undefined,
): string {
  const nordic = isNordicKompisLocale(locale);
  switch (product) {
    case "family":
      return nordic ? "Kompis" : "Buddy";
    case "kompis_web":
      return "Kompis Web";
    case "kompis_bedrift":
      return "Kompis Bedrift";
    case "website_kompis":
      return nordic ? "Website Kompis" : "Website Buddy";
    default: {
      const _exhaustive: never = product;
      return _exhaustive;
    }
  }
}

/** Display-only family product names. Companion helper names stay locale-aware. */
export function remapKompisFamilyProductNames(text: string): string {
  if (!text) return text;
  return text
    .replaceAll("Buddy Web", "Kompis Web")
    .replaceAll("Buddy Business", "Kompis Bedrift")
    .replaceAll("Buddy Firma", "Kompis Bedrift")
    .replaceAll("Buddy Empresa", "Kompis Bedrift")
    .replaceAll("Buddy Веб-сайт", "Kompis Web")
    .replaceAll("Buddy Бізнес-довідник", "Kompis Bedrift")
    .replaceAll("Buddy Бізнес", "Kompis Bedrift")
    .replaceAll("Kompis Företag", "Kompis Bedrift")
    .replaceAll("Kompis Virksomhed", "Kompis Bedrift");
}

/**
 * Rewrite leftover companion helper names for non-Nordic locales.
 * Family product names Kompis Web / Kompis Bedrift stay unchanged.
 * Safe for display strings only — never run on technical IDs or keys.
 */
export function localizeKompisBuddyCopy(
  text: string,
  locale: string | null | undefined,
): string {
  if (!text) return text;
  const remapped = remapKompisFamilyProductNames(text);
  if (isNordicKompisLocale(locale)) return remapped;
  return remapped
    .replaceAll("Kompis Web", "«KW»")
    .replaceAll("Kompis Bedrift", "«KB»")
    .replaceAll("Website Kompis", "Website Buddy")
    .replaceAll("Aipify Kompis", "Aipify Buddy")
    .replace(/\bKompis\b/g, "Buddy")
    .replaceAll("«KW»", "Kompis Web")
    .replaceAll("«KB»", "Kompis Bedrift");
}

/** Browser / Open Graph title fragment after the brand phrase. Public sales copy stays locale-aware. */
export function kompisWebSalesBrowserProductTitle(
  locale: string | null | undefined,
): string {
  return isNordicKompisLocale(locale) ? "Kompis Web" : "Buddy Web";
}

export function kompisWebSalesBrowserTitle(locale: string | null | undefined): string {
  return `Aipify works for you | ${kompisWebSalesBrowserProductTitle(locale)}`;
}
