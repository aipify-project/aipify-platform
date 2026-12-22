/**
 * CSP "copy sales link" eligibility — pure, client-safe, no I/O.
 *
 * The UI uses this to decide whether a copy/share action is offered. It mirrors the server-side
 * gates in `POST /api/certified-sales-partner/links` (which remain authoritative and are
 * re-evaluated on every link creation) — it never replaces them.
 *
 * A link may be copied ONLY when ALL hold:
 *  1. the product is not a future product and has a public destination,
 *  2. the partner is approved (`approved` | `active` | `certified`),
 *  3. the product is published by Platform (Core lists it in the partner overview),
 *  4. the partner's certification for that product has passed,
 *  5. the agreement has not been reported as missing by Core.
 */
import { evaluateAcademySalesEligibility, isAcademyProductId } from "./academy";
import { evaluateCompanyAcademySalesEligibility } from "./academy/company-sales-eligibility";
import { isCompanyAcademyProductKey } from "./academy/product-key";
import { CSP_LINK_ELIGIBLE_PARTNER_STATUSES } from "./partner-overview";
import { resolveCspProductDestination } from "./attribution-policy";
import { evaluateSalesLinkGates, type CspParsedOverview } from "./partner-overview";
import { CSP_CATALOG_PRODUCT_KEYS, CSP_CATALOG_PRODUCTS } from "./product-catalog-display";
import type { CspSalesLinkGate } from "./academy-quiz";

export const CSP_COPY_LINK_BLOCK_REASONS = [
  "future_product",
  "no_public_page",
  "partner_not_approved",
  "not_published",
  "not_certified",
  "agreement_missing",
] as const;
export type CspCopyLinkBlockReason = (typeof CSP_COPY_LINK_BLOCK_REASONS)[number];

export type CspCopyLinkEligibility = {
  allowed: boolean;
  /** First blocking reason in priority order; `null` when allowed. */
  reason: CspCopyLinkBlockReason | null;
  gates: CspSalesLinkGate;
  /** Direct training/certification link when certification is missing or revoked. */
  certificationHref: string | null;
};

function normalizeProductKey(value: string | null | undefined): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
}

/**
 * Copy-link eligibility keys follow Core published products, plus the static
 * orientation catalog. Sales Partner stays omitted until Core lists it.
 */
export function listCspCopyLinkEligibilityProductKeys(
  overview: CspParsedOverview,
): string[] {
  const keys = new Set<string>();
  for (const key of CSP_CATALOG_PRODUCT_KEYS) {
    const normalized = normalizeProductKey(key);
    if (normalized) keys.add(normalized);
  }
  for (const product of overview.products) {
    const normalized = normalizeProductKey(product.productKey);
    if (normalized) keys.add(normalized);
  }
  return [...keys];
}

export function evaluateCspCopyLinkEligibility(
  overview: CspParsedOverview,
  productKey: string,
): CspCopyLinkEligibility {
  const evaluation = evaluateSalesLinkGates(overview, productKey);
  const catalog = CSP_CATALOG_PRODUCTS.find((p) => p.key === productKey);

  let certificationHref: string | null = null;
  if (isAcademyProductId(productKey)) {
    const academy = evaluateAcademySalesEligibility({
      productKey,
      certifications: overview.certifications.map((c) => ({
        productKey: c.productKey ?? "",
        status: c.status ?? "not_started",
      })),
    });
    certificationHref = academy.certificationHref;
  } else if (isCompanyAcademyProductKey(productKey)) {
    const partnerApproved =
      overview.partnerStatus !== null &&
      (CSP_LINK_ELIGIBLE_PARTNER_STATUSES as readonly string[]).includes(overview.partnerStatus);
    const company = evaluateCompanyAcademySalesEligibility({
      productKey,
      partnerApproved,
      certifications: overview.certifications.map((c) => ({
        productKey: c.productKey ?? "",
        status: c.status ?? "not_started",
      })),
    });
    certificationHref = company.certificationHref;
    return {
      allowed: false,
      reason: company.eligible ? "not_published" : company.reason === "partner_not_approved"
        ? "partner_not_approved"
        : "not_certified",
      gates: {
        ...evaluation.gates,
        certificationPassed: company.eligible,
      },
      certificationHref: company.eligible ? null : certificationHref,
    };
  }

  let reason: CspCopyLinkBlockReason | null = null;
  if (catalog?.future === true || catalog?.sellable === false) reason = "future_product";
  else if (resolveCspProductDestination(productKey) === null) reason = "no_public_page";
  else if (!evaluation.gates.partnerApproved) reason = "partner_not_approved";
  else if (!evaluation.gates.productPublished) reason = "not_published";
  else if (!evaluation.gates.certificationPassed) reason = "not_certified";
  else if (!evaluation.gates.agreementAccepted) reason = "agreement_missing";

  return {
    allowed: reason === null && evaluation.allowed,
    reason,
    gates: evaluation.gates,
    certificationHref: reason === "not_certified" ? certificationHref : null,
  };
}

/**
 * First published product whose copy-link gates currently pass.
 * Core lists published products by product_key, so the first listed product
 * is not necessarily the certified one.
 */
export function firstEligibleCspSalesProductKey(
  overview: CspParsedOverview,
): string | null {
  for (const product of overview.products) {
    const productKey = product.productKey?.trim();
    if (!productKey) continue;
    if (evaluateCspCopyLinkEligibility(overview, productKey).allowed) {
      return productKey;
    }
  }
  return null;
}
