/**
 * Company-product sales eligibility from Academy certification.
 * Does not unlock Aipify attribution links for unpublished company catalog rows.
 */
import { isCompanyAcademyProductKey } from "./product-key";
import type { AcademyCertificationRecord } from "./eligibility";

export type CompanyAcademySalesEligibility = {
  productKey: string;
  eligible: boolean;
  reason:
    | "certified"
    | "certification_missing"
    | "certification_revoked"
    | "not_company_product"
    | "partner_not_approved";
  certificationHref: string | null;
};

function isActiveCert(row: AcademyCertificationRecord | undefined): boolean {
  if (!row) return false;
  if (row.revoked === true) return false;
  const status = row.status.trim().toLowerCase();
  return status === "passed" || status === "active" || status === "certified";
}

export function evaluateCompanyAcademySalesEligibility(input: {
  productKey: string;
  partnerApproved: boolean;
  certifications: readonly AcademyCertificationRecord[];
}): CompanyAcademySalesEligibility {
  const productKey = input.productKey.trim().toLowerCase();
  const href = `/app/sales-partner/academy?product=${encodeURIComponent(productKey)}`;
  if (!isCompanyAcademyProductKey(productKey)) {
    return {
      productKey,
      eligible: false,
      reason: "not_company_product",
      certificationHref: null,
    };
  }
  if (!input.partnerApproved) {
    return {
      productKey,
      eligible: false,
      reason: "partner_not_approved",
      certificationHref: href,
    };
  }
  const row = input.certifications.find((c) => c.productKey === productKey);
  if (row?.revoked === true || row?.status.trim().toLowerCase() === "revoked") {
    return {
      productKey,
      eligible: false,
      reason: "certification_revoked",
      certificationHref: href,
    };
  }
  if (!isActiveCert(row)) {
    return {
      productKey,
      eligible: false,
      reason: "certification_missing",
      certificationHref: href,
    };
  }
  return {
    productKey,
    eligible: true,
    reason: "certified",
    certificationHref: href,
  };
}
