/**
 * Product sales eligibility from verified Academy certifications.
 * Pure — no duplicate entitlement engine. Coordinate with Agent 1/2 for Core gates.
 */
import type { CspAcademyProductId } from "./types";
import { academyProductDisplayName } from "./product-labels";

export type AcademyCertificationRecord = {
  readonly productKey: string;
  /** passed | revoked | failed | not_started | … */
  readonly status: string;
  readonly revoked?: boolean;
};

export type AcademyEligibilityRequirement = {
  readonly productKey: CspAcademyProductId;
  /** Relative APP/partners path to the required certification track. */
  readonly certificationHref: string;
};

/** Default: selling a product requires that product's certification (when live). */
export const DEFAULT_ACADEMY_ELIGIBILITY_REQUIREMENTS: readonly AcademyEligibilityRequirement[] = [
  {
    productKey: "kompis_web",
    certificationHref: "/partners/academy/training?product=kompis_web",
  },
  {
    productKey: "kompis_bedrift",
    certificationHref: "/partners/academy/training?product=kompis_bedrift",
  },
  {
    productKey: "sales_partner",
    certificationHref: "/partners/academy/training?product=sales_partner",
  },
];

export type AcademyEligibilityResult = {
  readonly productKey: CspAcademyProductId;
  readonly eligible: boolean;
  readonly reason:
    | "certified"
    | "certification_missing"
    | "certification_revoked"
    | "requirement_not_configured";
  readonly certificationHref: string | null;
  readonly productLabel: string;
};

function isActiveCert(row: AcademyCertificationRecord | undefined): boolean {
  if (!row) return false;
  if (row.revoked === true) return false;
  const status = row.status.trim().toLowerCase();
  return status === "passed" || status === "active" || status === "certified";
}

/**
 * Evaluates whether certifications satisfy requirements for selling one product.
 * Does not invent Core entitlement — callers still enforce canIssueSalesLink / partner gates.
 */
export function evaluateAcademySalesEligibility(input: {
  productKey: CspAcademyProductId;
  certifications: readonly AcademyCertificationRecord[];
  requirements?: readonly AcademyEligibilityRequirement[];
  locale?: string;
}): AcademyEligibilityResult {
  const locale = input.locale ?? "en";
  const requirements = input.requirements ?? DEFAULT_ACADEMY_ELIGIBILITY_REQUIREMENTS;
  const req = requirements.find((r) => r.productKey === input.productKey);
  const productLabel = academyProductDisplayName(input.productKey, locale);
  if (!req) {
    return {
      productKey: input.productKey,
      eligible: false,
      reason: "requirement_not_configured",
      certificationHref: null,
      productLabel,
    };
  }
  const row = input.certifications.find((c) => c.productKey === input.productKey);
  if (row?.revoked === true || row?.status.trim().toLowerCase() === "revoked") {
    return {
      productKey: input.productKey,
      eligible: false,
      reason: "certification_revoked",
      certificationHref: req.certificationHref,
      productLabel,
    };
  }
  if (!isActiveCert(row)) {
    return {
      productKey: input.productKey,
      eligible: false,
      reason: "certification_missing",
      certificationHref: req.certificationHref,
      productLabel,
    };
  }
  return {
    productKey: input.productKey,
    eligible: true,
    reason: "certified",
    certificationHref: req.certificationHref,
    productLabel,
  };
}
