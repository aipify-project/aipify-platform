/**
 * Localized Academy product display labels for certificates and signatures.
 * Client-safe. No answer keys.
 */
import { pickLocale, type CspAcademyProductId, type CspLocaleBlock, localeBlock as L } from "./types";

const PRODUCT_NAMES: Readonly<Record<CspAcademyProductId, CspLocaleBlock>> = {
  kompis_web: L(
    "Kompis Web",
    "Kompis Web",
    "Kompis Web",
    "Kompis Web",
    "Kompis Web",
    "Kompis Web",
    "Kompis Web",
  ),
  kompis_bedrift: L(
    "Kompis Bedrift",
    "Kompis Bedrift",
    "Kompis Bedrift",
    "Kompis Bedrift",
    "Kompis Bedrift",
    "Kompis Bedrift",
    "Kompis Bedrift",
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
    "Certified Aipify Sales Partner – Kompis Web",
    "Certified Aipify Sales Partner – Kompis Web",
    "Certified Aipify Sales Partner – Kompis Web",
    "Certified Aipify Sales Partner – Kompis Web",
    "Certified Aipify Sales Partner – Kompis Web",
    "Certified Aipify Sales Partner – Kompis Web",
    "Certified Aipify Sales Partner – Kompis Web",
  ),
  kompis_bedrift: L(
    "Certified Aipify Sales Partner – Kompis Bedrift",
    "Certified Aipify Sales Partner – Kompis Bedrift",
    "Certified Aipify Sales Partner – Kompis Bedrift",
    "Certified Aipify Sales Partner – Kompis Bedrift",
    "Certified Aipify Sales Partner – Kompis Bedrift",
    "Certified Aipify Sales Partner – Kompis Bedrift",
    "Certified Aipify Sales Partner – Kompis Bedrift",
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

const COURSE_TITLES: Readonly<Record<CspAcademyProductId, CspLocaleBlock>> = {
  kompis_web: L(
    "Kompis Web – Sales certification",
    "Kompis Web – Salgssertifisering",
    "Kompis Web – Säljcertifiering",
    "Kompis Web – Salgscertificering",
    "Kompis Web – Certyfikacja sprzedażowa",
    "Kompis Web – Сертифікація з продажу",
    "Kompis Web – Certificación de ventas",
  ),
  kompis_bedrift: L(
    "Kompis Bedrift – Sales certification",
    "Kompis Bedrift – Salgssertifisering",
    "Kompis Bedrift – Säljcertifiering",
    "Kompis Bedrift – Salgscertificering",
    "Kompis Bedrift – Certyfikacja sprzedażowa",
    "Kompis Bedrift – Сертифікація з продажу",
    "Kompis Bedrift – Certificación de ventas",
  ),
  sales_partner: L(
    "Sales Partner – Sales certification",
    "Sales Partner – Salgssertifisering",
    "Sales Partner – Säljcertifiering",
    "Sales Partner – Salgscertificering",
    "Sales Partner – Certyfikacja sprzedażowa",
    "Sales Partner – Сертифікація з продажу",
    "Sales Partner – Certificación de ventas",
  ),
};

export function academyProductDisplayName(productId: CspAcademyProductId, locale: string): string {
  return pickLocale(PRODUCT_NAMES[productId], locale);
}

export function academyCourseDisplayTitle(
  productId: CspAcademyProductId,
  locale: string,
): string {
  return pickLocale(COURSE_TITLES[productId], locale);
}

/** True when Core returned a technical key instead of a configured course name. */
export function isRawAcademyCatalogTitle(
  title: string | null | undefined,
  productKey: string,
  courseKey?: string | null,
): boolean {
  const value = String(title ?? "").trim().toLowerCase();
  if (!value) return true;
  const product = productKey.trim().toLowerCase();
  const course = String(courseKey ?? "").trim().toLowerCase();
  return value === product || value === course || value === `${product}_v1`;
}

export function resolveAcademyCatalogTitle(input: {
  title?: string | null;
  productKey: string;
  courseKey?: string | null;
  locale: string;
}): string {
  const productKey = input.productKey.trim();
  if (
    isAcademyProductId(productKey) &&
    isRawAcademyCatalogTitle(input.title, productKey, input.courseKey)
  ) {
    return academyCourseDisplayTitle(productKey, input.locale);
  }
  const title = String(input.title ?? "").trim();
  if (title) return title;
  if (isAcademyProductId(productKey)) return academyCourseDisplayTitle(productKey, input.locale);
  return productKey;
}

export function academyCertificateTitle(productId: CspAcademyProductId, locale: string): string {
  return pickLocale(CERTIFICATE_TITLES[productId], locale);
}

export function isAcademyProductId(value: string): value is CspAcademyProductId {
  return value === "kompis_web" || value === "kompis_bedrift" || value === "sales_partner";
}

/** Localized product name from Academy families. Empty when the key has no official display name here. */
export function resolveConfiguredProductDisplayName(productKey: string, locale: string): string {
  const key = productKey.trim();
  if (!key) return "";
  if (isAcademyProductId(key) || key === "sales_partner_commercial") {
    return academyProductDisplayName(key === "sales_partner_commercial" ? "sales_partner" : key, locale);
  }
  return "";
}

/** Localized company certificate title. Never uses the Aipify Sales Partner qualification. */
export function companyCertificateTitle(
  productName: string,
  issuerName: string,
  locale: string,
): string {
  const product = productName.trim();
  const issuer = issuerName.trim();
  const lang = locale.trim().toLowerCase();
  if (lang === "no") return `Sertifisert – ${product} · ${issuer}`;
  if (lang === "sv") return `Certifierad – ${product} · ${issuer}`;
  if (lang === "da") return `Certificeret – ${product} · ${issuer}`;
  if (lang === "pl") return `Certyfikowany – ${product} · ${issuer}`;
  if (lang === "uk") return `Сертифіковано – ${product} · ${issuer}`;
  if (lang === "es") return `Certificado – ${product} · ${issuer}`;
  return `Certified – ${product} · ${issuer}`;
}
