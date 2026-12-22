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

const PLATFORM_CERTIFICATION_PREFIX: CspLocaleBlock = L(
  "Certified Aipify Sales Partner",
  "Sertifisert Aipify Sales Partner",
  "Certifierad Aipify Sales Partner",
  "Certificeret Aipify Sales Partner",
  "Certyfikowany Aipify Sales Partner",
  "Сертифікований Aipify Sales Partner",
  "Certificado Aipify Sales Partner",
);

const CERTIFICATE_TITLES: Readonly<Record<CspAcademyProductId, CspLocaleBlock>> = {
  kompis_web: L(
    "Certified Aipify Sales Partner – Kompis Web",
    "Sertifisert Aipify Sales Partner – Kompis Web",
    "Certifierad Aipify Sales Partner – Kompis Web",
    "Certificeret Aipify Sales Partner – Kompis Web",
    "Certyfikowany Aipify Sales Partner – Kompis Web",
    "Сертифікований Aipify Sales Partner – Kompis Web",
    "Certificado Aipify Sales Partner – Kompis Web",
  ),
  kompis_bedrift: L(
    "Certified Aipify Sales Partner – Kompis Bedrift",
    "Sertifisert Aipify Sales Partner – Kompis Bedrift",
    "Certifierad Aipify Sales Partner – Kompis Bedrift",
    "Certificeret Aipify Sales Partner – Kompis Bedrift",
    "Certyfikowany Aipify Sales Partner – Kompis Bedrift",
    "Сертифікований Aipify Sales Partner – Kompis Bedrift",
    "Certificado Aipify Sales Partner – Kompis Bedrift",
  ),
  sales_partner: L(
    "Certified Aipify Sales Partner – Sales Partner",
    "Sertifisert Aipify Sales Partner – Sales Partner",
    "Certifierad Aipify Sales Partner – Sales Partner",
    "Certificeret Aipify Sales Partner – Sales Partner",
    "Certyfikowany Aipify Sales Partner – Sales Partner",
    "Сертифікований Aipify Sales Partner – Sales Partner",
    "Certificado Aipify Sales Partner – Sales Partner",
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

/** Localized platform qualification prefix used on certificates and seller signatures. */
export function academyCertificationPrefix(locale: string): string {
  return pickLocale(PLATFORM_CERTIFICATION_PREFIX, locale);
}

/** Localized Aipify Group issuer country. Company issuer countries stay as stored. */
export function localizePlatformIssuerCountry(
  country: string,
  locale: string,
  issuerKind: "platform" | "company" = "platform",
): string {
  const value = country.trim();
  if (issuerKind !== "platform") return value;
  if (value === "Norway" || value === "NO") return pickLocale(PLATFORM_ISSUER_COUNTRY, locale);
  return value;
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

const PLATFORM_ISSUER_COUNTRY: CspLocaleBlock = L(
  "Norway",
  "Norge",
  "Norge",
  "Norge",
  "Norwegia",
  "Норвегія",
  "Noruega",
);

const COMPANY_CERTIFICATION_WORD: CspLocaleBlock = L(
  "Certified",
  "Sertifisert",
  "Certifierad",
  "Certificeret",
  "Certyfikowany",
  "Сертифіковано",
  "Certificado",
);

/** Localized company qualification word. Never uses the Aipify Sales Partner qualification. */
export function companyCertificationWord(locale: string): string {
  return pickLocale(COMPANY_CERTIFICATION_WORD, locale);
}

/** Localized company certificate title. Never uses the Aipify Sales Partner qualification. */
export function companyCertificateTitle(
  productName: string,
  issuerName: string,
  locale: string,
): string {
  const product = productName.trim();
  const issuer = issuerName.trim();
  return `${companyCertificationWord(locale)} – ${product} · ${issuer}`;
}
