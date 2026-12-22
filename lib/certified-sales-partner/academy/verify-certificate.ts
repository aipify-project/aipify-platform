/**
 * Public certificate verification — SERVER-ONLY.
 * Looks up a reversible certificate id (`{productKey}-{partnerUuid}`) with direct Core reads.
 * Returns minimal public fields only (no bank, commission, email, or private partner data).
 */
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import {
  academyCertificateTitle,
  companyCertificateTitle,
  isAcademyProductId,
  localizePlatformIssuerCountry,
} from "./product-labels";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/lib/i18n/config";
import { CSP_CERTIFICATE_ID_PATTERN, parseCspCertificateId } from "./certificate";
import { resolveCertificateIssuer } from "./certificate-issuer";
import { isAcademyCertificateProductKey } from "./product-key";
import { resolveAuthorizedCompanyIssuerIdentity } from "./company-issuer-identity";
import { loadPublishedCoreCourse } from "./core-question-bank";

export type CspPublicCertificateStatus = "valid" | "revoked" | "not_found" | "unavailable";

export type CspPublicCertificateVerification = {
  status: CspPublicCertificateStatus;
  certificateId: string;
  productLabel: string;
  issuer: string;
  orgNumber: string;
  country: string;
  /** ISO date (YYYY-MM-DD) when valid/revoked; null when not found. */
  issuedOn: string | null;
  /** Privacy-limited display name (initials) when valid; never full legal name on public page. */
  holderInitials: string | null;
  issuerKind: "platform" | "company" | null;
};

function initialsFromName(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3);
  if (parts.length === 0) return "";
  return parts.map((p) => p.charAt(0).toUpperCase()).join("·");
}

/**
 * Verifies a certificate id against Core. Fail-closed on config/service errors.
 * Uses direct partner+product lookup — no table scan.
 * Supports platform Academy tracks and authorized company product keys.
 */
function normalizeVerifyLocale(locale: string | undefined): Locale {
  if (locale && (LOCALES as readonly string[]).includes(locale)) return locale as Locale;
  return DEFAULT_LOCALE;
}

export async function verifyCspCertificatePublic(
  certificateId: string,
  localeInput?: string,
): Promise<CspPublicCertificateVerification> {
  const id = certificateId.trim();
  const locale = normalizeVerifyLocale(localeInput);
  const empty = {
    certificateId: id,
    productLabel: "",
    issuer: "",
    orgNumber: "",
    country: "",
    issuedOn: null as string | null,
    holderInitials: null as string | null,
    issuerKind: null as "platform" | "company" | null,
  };

  if (!CSP_CERTIFICATE_ID_PATTERN.test(id)) {
    return { ...empty, status: "not_found" };
  }

  const parsed = parseCspCertificateId(id);
  if (!parsed || !isAcademyCertificateProductKey(parsed.productKey)) {
    return { ...empty, status: "not_found" };
  }

  let issuerLegal = "";
  let issuerOrg = "";
  let issuerCountry = "";
  let productLabel = "";
  let issuerKind: "platform" | "company" | null = null;

  if (isAcademyProductId(parsed.productKey)) {
    const issuer = resolveCertificateIssuer({ productKey: parsed.productKey });
    if (!issuer) return { ...empty, status: "unavailable" };
    issuerLegal = issuer.legalCompanyName;
    issuerOrg = issuer.organizationNumber;
    issuerCountry = issuer.country;
    productLabel = academyCertificateTitle(parsed.productKey, locale);
    issuerKind = "platform";
  } else {
    const course = await loadPublishedCoreCourse({
      productKey: parsed.productKey,
      publishedOnly: false,
    });
    if (!course || course.issuerKind !== "company" || !course.issuerOrganizationId) {
      return { ...empty, status: "unavailable" };
    }
    const identity = await resolveAuthorizedCompanyIssuerIdentity(course.issuerOrganizationId);
    if (!identity?.complete || !identity.organizationNumber || !identity.country) {
      return { ...empty, status: "unavailable" };
    }
    issuerLegal = identity.legalName;
    issuerOrg = identity.organizationNumber;
    issuerCountry = identity.country;
    productLabel = companyCertificateTitle(course.title, identity.legalName, locale);
    issuerKind = "company";
  }

  const base = {
    certificateId: id,
    productLabel,
    issuer: issuerLegal,
    orgNumber: issuerOrg,
    country: localizePlatformIssuerCountry(
      issuerCountry,
      locale,
      issuerKind === "company" ? "company" : "platform",
    ),
    issuedOn: null as string | null,
    holderInitials: null as string | null,
    issuerKind,
  };

  try {
    const admin = createServiceRoleClient();
    const { data: product, error: productError } = await admin
      .from("csp_sales_products")
      .select("id")
      .eq("product_key", parsed.productKey)
      .maybeSingle();
    if (productError || !product?.id) {
      return { ...base, status: "unavailable" };
    }

    const { data: partnerRow, error } = await admin
      .from("csp_product_certifications")
      .select("partner_id, status, passed_at, score")
      .eq("product_id", product.id)
      .eq("partner_id", parsed.partnerId)
      .maybeSingle();

    if (error) {
      return { ...base, status: "unavailable" };
    }
    let row = partnerRow;
    if (!row) {
      const learnerLookup = await admin
        .from("csp_product_certifications")
        .select("partner_id, learner_auth_user_id, status, passed_at, score")
        .eq("product_id", product.id)
        .eq("learner_auth_user_id", parsed.partnerId)
        .maybeSingle();
      if (learnerLookup.error) {
        row = null;
      } else {
        row = learnerLookup.data;
      }
    }
    if (!row) {
      return { ...base, status: "not_found" };
    }

    const issuedOn =
      typeof row.passed_at === "string" && row.passed_at.length >= 10
        ? row.passed_at.slice(0, 10)
        : null;

    if (row.status === "revoked") {
      return { ...base, status: "revoked", issuedOn };
    }
    if (row.status !== "passed") {
      return { ...base, status: "not_found" };
    }

    const { data: partner } = await admin
      .from("csp_partner_profiles")
      .select("display_name, status")
      .eq("id", parsed.partnerId)
      .maybeSingle();

    let displayName =
      partner && typeof partner.display_name === "string" ? partner.display_name : "";
    const partnerStatus = partner && typeof partner.status === "string" ? partner.status : "";
    if (["suspended", "rejected", "terminated"].includes(partnerStatus)) {
      return { ...base, status: "revoked", issuedOn };
    }
    if (!partner) {
      const { data: profile } = await admin
        .from("growth_partner_app_profiles")
        .select("full_name, partner_status")
        .eq("auth_user_id", parsed.partnerId)
        .maybeSingle();
      displayName = profile && typeof profile.full_name === "string" ? profile.full_name : "";
      const publicStatus =
        profile && typeof profile.partner_status === "string" ? profile.partner_status : "";
      if (["suspended", "rejected", "terminated", "declined"].includes(publicStatus)) {
        return { ...base, status: "revoked", issuedOn };
      }
    }

    return {
      ...base,
      status: "valid",
      issuedOn,
      holderInitials: initialsFromName(displayName) || null,
    };
  } catch {
    return { ...base, status: "unavailable" };
  }
}
