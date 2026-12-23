/**
 * CSP Academy — certificate metadata and reversible IDs (client-safe).
 * PDF rendering lives in `certificate-pdf.ts` (server-only: node:fs + pdf-lib).
 *
 * Issuer identity comes from an explicit `CspCertificateIssuerSource` (platform COMPANY_CONFIG
 * for Aipify tracks, or a merchant company profile for external courses). Never invent Aipify
 * branding for non-platform courses. Missing org number / issuer → fail closed.
 */
import { COMPANY_CONFIG } from "@/lib/company/company.config";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/lib/i18n/config";
import {
  academyCertificateTitle,
  academyProductDisplayName,
  companyCertificateTitle,
  isAcademyProductId,
  localizePlatformIssuerCountry,
} from "./product-labels";
import { isAcademyCertificateProductKey } from "./product-key";
import type { CspAcademyProductId } from "./types";

/** @deprecated Prefer academyCertificateTitle(productId, locale) — kept for Web regression. */
export const CSP_CERTIFICATE_PRODUCT_LABEL = "Certified Aipify Sales Partner – Kompis Web" as const;
export const CSP_CERTIFICATE_VERIFY_PATH_PREFIX = "/partners/academy/verify/" as const;

export const CSP_CERTIFICATE_BLOCKED = {
  orgNumberMissing: "csp_certificate_blocked_org_number_missing",
  issuerMissing: "csp_certificate_blocked_issuer_missing",
  invalidName: "csp_certificate_invalid_full_name",
  invalidPassedAt: "csp_certificate_invalid_passed_at",
  invalidLocale: "csp_certificate_invalid_locale",
  invalidCertificateId: "csp_certificate_invalid_certificate_id",
} as const;

/** Issuer identity source — `COMPANY_CONFIG` satisfies this shape; tests may inject a variant. */
export type CspCertificateIssuerSource = {
  readonly legalCompanyName: string;
  readonly organizationNumber: string;
  readonly country: string;
};

export type CspCertificateMeta = {
  fullName: string;
  productId: string;
  productLabel: string;
  productName: string;
  certificateId: string;
  /** ISO 8601 (UTC). */
  passedAt: string;
  issuer: string;
  orgNumber: string;
  country: string;
  locale: Locale;
  verifyPath: string;
  /** platform = Aipify Group AS; company = merchant issuer (never Aipify branding). */
  issuerKind: "platform" | "company";
  /** Asset under academy/assets when present; null → text-only issuer header (no Aipify logo). */
  logoAssetName: string | null;
  /** Company issuer HTTPS URL or private storage path. Never used for platform tracks. */
  logoUrl: string | null;
};

export type CspCertificateInput = {
  fullName: string;
  passedAt: string | Date;
  locale?: string;
  /** Academy product track — defaults to kompis_web for legacy callers. */
  productId?: CspAcademyProductId | string;
  /** Preferred: a server-generated UUID. When omitted, an id is derived deterministically (see below). */
  certificateId?: string;
  /** Extra entropy for derived ids (e.g. partner id + attempt id). Never shown to users. */
  derivationSeed?: string;
};

/** 32-char product key + hyphen + UUID = 69; allow up to 80. */
export const CSP_CERTIFICATE_ID_PATTERN = /^[0-9a-zA-Z_-]{8,80}$/;
const CERTIFICATE_ID_PATTERN = CSP_CERTIFICATE_ID_PATTERN;
const MAX_NAME_LENGTH = 120;

/** FNV-1a 32-bit hash with a salt so four independent words can be produced. */
function fnv32(input: string, salt: number): number {
  let h = (0x811c9dc5 ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Derives a UUID-shaped id from the inputs (deterministic — same input, same id).
 * Prefer passing a real UUID from the server; this keeps the builder pure.
 */
export function deriveCertificateId(seed: string): string {
  const hex = [0, 1, 2, 3].map((salt) => fnv32(seed, salt).toString(16).padStart(8, "0")).join("");
  const variantNibble = "89ab"[parseInt(hex[16], 16) % 4];
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `${variantNibble}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

const PARTNER_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRODUCT_KEY_RE = /^[a-z0-9_]{2,32}$/;

/**
 * Stable, reversible certificate id: `{productKey}-{partnerUuid}`.
 * Enables O(1) public verify without scanning certification rows.
 * Used by submit, download, Admin drawer, and public verification so the id never diverges.
 */
export function deriveCspCertificateId(partnerId: string, productKey: string): string {
  const partner = partnerId.trim();
  const product = productKey.trim().toLowerCase();
  if (!PARTNER_UUID_RE.test(partner) || !PRODUCT_KEY_RE.test(product)) {
    // Fail closed to a deterministic but non-reversible legacy shape only for invalid inputs
    // (tests / defensive); production callers always pass a UUID partner id.
    return deriveCertificateId(`csp-certificate|${partner}|${product}`);
  }
  return `${product}-${partner}`;
}

/** Parses a reversible certificate id into product key + partner id. */
export function parseCspCertificateId(
  certificateId: string,
): { productKey: string; partnerId: string } | null {
  const id = certificateId.trim();
  const match = /^([a-z0-9_]{2,32})-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(
    id,
  );
  if (!match) return null;
  return { productKey: match[1].toLowerCase(), partnerId: match[2].toLowerCase() };
}

function normaliseLocale(locale: string | undefined): Locale {
  if (locale === undefined) return DEFAULT_LOCALE;
  if ((LOCALES as readonly string[]).includes(locale)) return locale as Locale;
  throw new Error(CSP_CERTIFICATE_BLOCKED.invalidLocale);
}

export type BuildCertificateMetaOptions = {
  /** Defaults to COMPANY_CONFIG (platform). Pass merchant identity for company courses. */
  company?: CspCertificateIssuerSource;
  issuerKind?: "platform" | "company";
  logoAssetName?: string | null;
  logoUrl?: string | null;
  /** Company tracks: catalog/course title. Never used to relabel platform tracks. */
  productName?: string | null;
  productLabel?: string | null;
};

function isLegacyIssuerSourceArg(
  value: CspCertificateIssuerSource | BuildCertificateMetaOptions,
): value is CspCertificateIssuerSource {
  return (
    "legalCompanyName" in value &&
    "organizationNumber" in value &&
    !("company" in value) &&
    !("issuerKind" in value) &&
    !("logoAssetName" in value)
  );
}

/**
 * Builds certificate metadata. Throws (blocks) when the issuer organization number is missing.
 *
 * @param options.company defaults to the authoritative `COMPANY_CONFIG` for platform tracks.
 */
export function buildCertificateMeta(
  input: CspCertificateInput,
  companyOrOptions: CspCertificateIssuerSource | BuildCertificateMetaOptions = COMPANY_CONFIG,
): CspCertificateMeta {
  const options: BuildCertificateMetaOptions = isLegacyIssuerSourceArg(companyOrOptions)
    ? {
        company: companyOrOptions,
        issuerKind: "platform",
        logoAssetName: "aipify-logo-dark.png",
      }
    : companyOrOptions;

  const company = options.company ?? COMPANY_CONFIG;
  const issuerKind = options.issuerKind ?? "platform";
  const logoAssetName =
    options.logoAssetName !== undefined
      ? options.logoAssetName
      : issuerKind === "platform"
        ? "aipify-logo-dark.png"
        : null;
  const logoUrl =
    issuerKind === "company" && typeof options.logoUrl === "string" && options.logoUrl.trim()
      ? options.logoUrl.trim()
      : null;

  const orgNumber = (company.organizationNumber ?? "").trim();
  if (!orgNumber) throw new Error(CSP_CERTIFICATE_BLOCKED.orgNumberMissing);
  const issuer = (company.legalCompanyName ?? "").trim();
  const country = (company.country ?? "").trim();
  if (!issuer || !country) throw new Error(CSP_CERTIFICATE_BLOCKED.issuerMissing);
  if (issuerKind === "company" && issuer === COMPANY_CONFIG.legalCompanyName) {
    throw new Error(CSP_CERTIFICATE_BLOCKED.issuerMissing);
  }

  const fullName = (input.fullName ?? "").replace(/\s+/g, " ").trim();
  if (!fullName || fullName.length > MAX_NAME_LENGTH) throw new Error(CSP_CERTIFICATE_BLOCKED.invalidName);

  const passed = input.passedAt instanceof Date ? input.passedAt : new Date(input.passedAt);
  if (Number.isNaN(passed.getTime())) throw new Error(CSP_CERTIFICATE_BLOCKED.invalidPassedAt);
  const passedAt = passed.toISOString();

  const locale = normaliseLocale(input.locale);
  const requestedProduct =
    typeof input.productId === "string" && isAcademyCertificateProductKey(input.productId)
      ? input.productId.trim().toLowerCase()
      : "kompis_web";
  const productId = requestedProduct;
  const platformProduct = isAcademyProductId(productId);
  if (!platformProduct && issuerKind !== "company") {
    throw new Error(CSP_CERTIFICATE_BLOCKED.issuerMissing);
  }

  const certificateId =
    input.certificateId !== undefined
      ? input.certificateId
      : deriveCertificateId([fullName, passedAt, locale, productId, input.derivationSeed ?? ""].join("|"));
  if (!CERTIFICATE_ID_PATTERN.test(certificateId)) throw new Error(CSP_CERTIFICATE_BLOCKED.invalidCertificateId);

  const companyProductName = (options.productName ?? "").trim() || productId;
  const companyProductLabel =
    (options.productLabel ?? "").trim() ||
    companyCertificateTitle(companyProductName, issuer, locale);

  return {
    fullName,
    productId,
    productLabel: platformProduct
      ? academyCertificateTitle(productId as CspAcademyProductId, locale)
      : companyProductLabel,
    productName: platformProduct
      ? academyProductDisplayName(productId as CspAcademyProductId, locale)
      : companyProductName,
    certificateId,
    passedAt,
    issuer,
    orgNumber,
    country: localizePlatformIssuerCountry(country, locale, issuerKind),
    locale,
    verifyPath: `${CSP_CERTIFICATE_VERIFY_PATH_PREFIX}${certificateId}`,
    issuerKind,
    logoAssetName,
    logoUrl,
  };
}

// ───────────────────────── Localized PDF copy ─────────────────────────

export type CertificatePdfCopy = {
  title: string;
  partnerTitle: string;
  certifiesThat: string;
  completedAssessment: string;
  productName: string;
  certificateId: string;
  datePassed: string;
  issuedBy: string;
  orgNumberLabel: string;
  verify: string;
  /** Visual gold-seal word only — not a legal/state accreditation claim. */
  certifiedSeal: string;
};

export function certificatePdfCopy(
  locale: Locale,
  productId: CspAcademyProductId = "kompis_web",
): CertificatePdfCopy {
  const productName = academyProductDisplayName(productId, locale);
  switch (locale) {
    case "no":
      return {
        title: "Prestasjonsbevis",
        partnerTitle: "Offisiell produktsertifisering",
        certifiesThat: "Dette bekrefter at",
        completedAssessment: "har bestått godkjent produktsertifisering for",
        productName,
        certificateId: "Sertifikat-ID",
        datePassed: "Dato",
        issuedBy: "Utstedt av",
        orgNumberLabel: "Org.nr.",
        verify: "Verifiser",
        certifiedSeal: "SERTIFISERT",
      };
    case "sv":
      return {
        title: "Prestationsbevis",
        partnerTitle: "Officiell produktcertifiering",
        certifiesThat: "Detta intygar att",
        completedAssessment: "har klarat godkänd produktcertifiering för",
        productName,
        certificateId: "Certifikat-ID",
        datePassed: "Datum",
        issuedBy: "Utfärdat av",
        orgNumberLabel: "Org.nr.",
        verify: "Verifiera",
        certifiedSeal: "CERTIFIERAD",
      };
    case "da":
      return {
        title: "Præstationsbevis",
        partnerTitle: "Officiel produktcertificering",
        certifiesThat: "Dette bekræfter, at",
        completedAssessment: "har bestået godkendt produktcertificering for",
        productName,
        certificateId: "Certifikat-ID",
        datePassed: "Dato",
        issuedBy: "Udstedt af",
        orgNumberLabel: "CVR",
        verify: "Verificér",
        certifiedSeal: "CERTIFICERET",
      };
    case "pl":
      return {
        title: "Certyfikat osiągnięć",
        partnerTitle: "Oficjalna certyfikacja produktu",
        certifiesThat: "Niniejszym potwierdza się, że",
        completedAssessment: "pomyślnie ukończył(a) certyfikację produktu",
        productName,
        certificateId: "ID certyfikatu",
        datePassed: "Data",
        issuedBy: "Wystawca",
        orgNumberLabel: "Nr org.",
        verify: "Weryfikuj",
        certifiedSeal: "CERTYFIKOWANY",
      };
    case "uk":
      return {
        title: "Сертифікат досягнень",
        partnerTitle: "Офіційна сертифікація продукту",
        certifiesThat: "Цим підтверджується, що",
        completedAssessment: "успішно пройшов(ла) сертифікацію продукту",
        productName,
        certificateId: "ID сертифіката",
        datePassed: "Дата",
        issuedBy: "Видавець",
        orgNumberLabel: "Орг. №",
        verify: "Перевірити",
        certifiedSeal: "СЕРТИФІКОВАНО",
      };
    case "es":
      return {
        title: "Certificado de logro",
        partnerTitle: "Certificación oficial de producto",
        certifiesThat: "Se certifica que",
        completedAssessment: "ha completado con éxito la certificación de producto de",
        productName,
        certificateId: "ID del certificado",
        datePassed: "Fecha",
        issuedBy: "Emitido por",
        orgNumberLabel: "N.º org.",
        verify: "Verificar",
        certifiedSeal: "CERTIFICADO",
      };
    default:
      return {
        title: "Certificate of Achievement",
        partnerTitle: "Official product certification",
        certifiesThat: "This certifies that",
        completedAssessment: "has successfully completed the product certification assessment for",
        productName,
        certificateId: "Certificate ID",
        datePassed: "Date passed",
        issuedBy: "Issued by",
        orgNumberLabel: "Org. no.",
        verify: "Verify",
        certifiedSeal: "CERTIFIED",
      };
  }
}

/** Identity helper for Unicode certificate text (no transliteration). */
export function toPdfSafeText(value: string): string {
  return value.normalize("NFC");
}

/**
 * Short, deterministic display reference derived from the reversible certificate id.
 * Full id remains authoritative for verify routes — this is presentation only.
 */
export function formatCertificateDisplayRef(certificateId: string): string {
  const parsed = parseCspCertificateId(certificateId);
  if (!parsed) {
    const id = certificateId.trim();
    if (id.length <= 22) return id;
    return `${id.slice(0, 10)}…${id.slice(-8)}`;
  }
  return `${parsed.productKey} · ${parsed.partnerId.slice(-8)}`;
}

/** Canonical public origin for partner certificate verification links. */
export const CSP_CERTIFICATE_PUBLIC_ORIGIN = "https://app.aipify.ai" as const;

/** Full HTTPS verification URL for a certificate verify path or absolute URL. */
export function buildCertificateVerifyUrl(verifyPathOrUrl: string): string {
  const value = verifyPathOrUrl.trim();
  if (/^https:\/\//i.test(value)) return value;
  const path = value.startsWith("/") ? value : `/${value}`;
  return `${CSP_CERTIFICATE_PUBLIC_ORIGIN}${path}`;
}
