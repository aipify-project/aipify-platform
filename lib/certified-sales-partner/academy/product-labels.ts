/**
 * Localized Academy product display labels for certificates and signatures.
 * Client-safe. No answer keys.
 */
import { pickLocale, type CspAcademyProductId, type CspLocaleBlock, localeBlock as L } from "./types";

const PRODUCT_NAMES: Readonly<Record<CspAcademyProductId, CspLocaleBlock>> = {
  kompis_web: L(
    "Buddy Web",
    "Kompis Web",
    "Kompis Web",
    "Kompis Web",
    "Buddy Web",
    "Buddy Web",
    "Buddy Web",
  ),
  kompis_bedrift: L(
    "Buddy Business",
    "Kompis Bedrift",
    "Kompis Bedrift",
    "Kompis Bedrift",
    "Buddy Business",
    "Buddy Business",
    "Buddy Business",
  ),
  sales_partner: L(
    "Sales Partner",
    "Sales Partner",
    "Sales Partner",
    "Sales Partner",
    "Sales Partner",
    "Sales Partner",
    "Sales Partner",
  ),
};

const CERTIFICATE_TITLES: Readonly<Record<CspAcademyProductId, CspLocaleBlock>> = {
  kompis_web: L(
    "Certified Aipify Sales Partner – Buddy Web",
    "Certified Aipify Sales Partner – Kompis Web",
    "Certified Aipify Sales Partner – Kompis Web",
    "Certified Aipify Sales Partner – Kompis Web",
    "Certified Aipify Sales Partner – Buddy Web",
    "Certified Aipify Sales Partner – Buddy Web",
    "Certified Aipify Sales Partner – Buddy Web",
  ),
  kompis_bedrift: L(
    "Certified Aipify Sales Partner – Buddy Business",
    "Certified Aipify Sales Partner – Kompis Bedrift",
    "Certified Aipify Sales Partner – Kompis Bedrift",
    "Certified Aipify Sales Partner – Kompis Bedrift",
    "Certified Aipify Sales Partner – Buddy Business",
    "Certified Aipify Sales Partner – Buddy Business",
    "Certified Aipify Sales Partner – Buddy Business",
  ),
  sales_partner: L(
    "Certified Aipify Sales Partner – Sales Partner",
    "Certified Aipify Sales Partner – Sales Partner",
    "Certified Aipify Sales Partner – Sales Partner",
    "Certified Aipify Sales Partner – Sales Partner",
    "Certified Aipify Sales Partner – Sales Partner",
    "Certified Aipify Sales Partner – Sales Partner",
    "Certified Aipify Sales Partner – Sales Partner",
  ),
};

export function academyProductDisplayName(productId: CspAcademyProductId, locale: string): string {
  return pickLocale(PRODUCT_NAMES[productId], locale);
}

export function academyCertificateTitle(productId: CspAcademyProductId, locale: string): string {
  return pickLocale(CERTIFICATE_TITLES[productId], locale);
}

export function isAcademyProductId(value: string): value is CspAcademyProductId {
  return value === "kompis_web" || value === "kompis_bedrift" || value === "sales_partner";
}
