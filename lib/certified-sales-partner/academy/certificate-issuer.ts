/**
 * Certificate issuer resolution — platform (Aipify Group AS) vs company merchant.
 *
 * Aipify-owned Academy tracks use COMPANY_CONFIG.
 * External company courses must supply their own legal name / org / country / logo;
 * never fall back to "Aipify Group AS" for a non-platform issuer.
 */
import { COMPANY_CONFIG } from "@/lib/company/company.config";
import type { CspCertificateIssuerSource } from "./certificate";
import type { CspAcademyProductId } from "./types";

/** Built-in Aipify product tracks — issuer is always the platform company. */
export const AIPIFY_PLATFORM_ACADEMY_PRODUCTS: readonly CspAcademyProductId[] = [
  "kompis_web",
  "kompis_bedrift",
  "sales_partner",
] as const;

export type CspCertificateIssuerKind = "platform" | "company";

export type CspResolvedCertificateIssuer = CspCertificateIssuerSource & {
  readonly kind: CspCertificateIssuerKind;
  /** Optional absolute or repo-relative path for PDF embedding; null → text-only header. */
  readonly logoAssetName: string | null;
};

export function isAipifyPlatformAcademyProduct(productKey: string): productKey is CspAcademyProductId {
  return (AIPIFY_PLATFORM_ACADEMY_PRODUCTS as readonly string[]).includes(productKey);
}

export function aipifyPlatformCertificateIssuer(): CspResolvedCertificateIssuer {
  return {
    kind: "platform",
    legalCompanyName: COMPANY_CONFIG.legalCompanyName,
    organizationNumber: COMPANY_CONFIG.organizationNumber,
    country: COMPANY_CONFIG.country,
    logoAssetName: "aipify-logo-dark.png",
  };
}

/**
 * Resolve issuer for a certificate.
 * - Platform tracks → Aipify Group AS + official logo.
 * - Company tracks → require explicit issuer; never invent Aipify branding.
 */
export function resolveCertificateIssuer(input: {
  productKey: string;
  companyIssuer?: CspCertificateIssuerSource | null;
  companyLogoAssetName?: string | null;
}): CspResolvedCertificateIssuer | null {
  if (isAipifyPlatformAcademyProduct(input.productKey)) {
    return aipifyPlatformCertificateIssuer();
  }

  const company = input.companyIssuer;
  if (!company) return null;
  const legalCompanyName = (company.legalCompanyName ?? "").trim();
  const organizationNumber = (company.organizationNumber ?? "").trim();
  const country = (company.country ?? "").trim();
  if (!legalCompanyName || !organizationNumber || !country) return null;

  // Never label a non-platform course with Aipify Group AS identity.
  if (legalCompanyName === COMPANY_CONFIG.legalCompanyName) {
    return null;
  }

  return {
    kind: "company",
    legalCompanyName,
    organizationNumber,
    country,
    logoAssetName: input.companyLogoAssetName?.trim() || null,
  };
}
