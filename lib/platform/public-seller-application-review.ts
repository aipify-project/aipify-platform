import { isCspPublicSellingStatus } from "@/lib/certified-sales-partner/public-csp-referral-status";

/** Existing public seller application statuses that still need a Platform decision. */
export const PUBLIC_SELLER_REVIEW_STATUSES = [
  "certification_required",
  "pending",
  "registered",
  "under_review",
  "needs_information",
] as const;

export const PUBLIC_SELLER_DECIDE_STATUSES = [
  "under_review",
  "needs_information",
  "approved",
  "rejected",
  "suspended",
] as const;

export type PublicSellerDecideStatus = (typeof PUBLIC_SELLER_DECIDE_STATUSES)[number];

const REVIEW = new Set<string>(PUBLIC_SELLER_REVIEW_STATUSES);
const DECIDE = new Set<string>(PUBLIC_SELLER_DECIDE_STATUSES);
const PROGRAM_APPROVED = new Set(["approved", "certified", "active"]);
const CERTIFIED = new Set(["passed", "certified", "verified"]);
const CERT_BLOCKED = new Set(["failed", "expired", "revoked"]);
const BLOCKED = new Set(["suspended", "rejected", "revoked", "cancelled", "inactive"]);
const REGISTRY_BLOCKED = new Set(["cancelled", "archived", "suspended", "deleted"]);

export function publicSellerApplicationNeedsReview(status: string | null | undefined): boolean {
  return REVIEW.has((status ?? "").trim().toLowerCase());
}

const PROFILE_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isPublicSellerProfileId(value: unknown): value is string {
  return typeof value === "string" && PROFILE_ID_RE.test(value);
}

export function isPublicSellerDecideStatus(status: string | null | undefined): status is PublicSellerDecideStatus {
  return DECIDE.has((status ?? "").trim().toLowerCase());
}

export function publicSellerRegistryBlocksApproval(
  customerStatus: string | null | undefined,
  customerMarkedRemoved: boolean,
): boolean {
  return customerMarkedRemoved || REGISTRY_BLOCKED.has((customerStatus ?? "").trim().toLowerCase());
}

export function publicSellerDecideRequiresReason(status: string | null | undefined): boolean {
  const value = (status ?? "").trim().toLowerCase();
  return value === "needs_information" || value === "rejected" || value === "suspended";
}

export function publicSellerProgramApproved(status: string | null | undefined): boolean {
  return PROGRAM_APPROVED.has((status ?? "").trim().toLowerCase());
}

export function publicSellerCertificationComplete(status: string | null | undefined): boolean {
  const value = (status ?? "").trim().toLowerCase();
  if (CERT_BLOCKED.has(value)) return false;
  return CERTIFIED.has(value);
}

/** Sales rights require program approval and a valid certification. Either gate alone is not enough. */
export function publicSellerSalesRightsGranted(
  partnerStatus?: string | null,
  certificationStatus?: string | null,
): boolean {
  const partner = (partnerStatus ?? "").trim().toLowerCase();
  if (BLOCKED.has(partner)) return false;
  return publicSellerProgramApproved(partner) && publicSellerCertificationComplete(certificationStatus);
}

/**
 * Product sale rights are order-independent: approval and certification may
 * complete in either order. A selling CSP partner and that product's passed
 * certificate are still required before a public product link can open.
 */
export function publicSellerProductSalesRightsGranted(input: {
  partnerStatus?: string | null;
  certificationStatus?: string | null;
  cspStatus?: string | null;
  productCertificationStatus?: string | null;
}): boolean {
  if (!publicSellerSalesRightsGranted(input.partnerStatus, input.certificationStatus)) {
    return false;
  }
  if (!isCspPublicSellingStatus(input.cspStatus)) return false;
  return (input.productCertificationStatus ?? "").trim().toLowerCase() === "passed";
}

export function isGrowthPartnerPublicSlug(value: string | null | undefined): boolean {
  const slug = (value ?? "").trim().toLowerCase();
  if (!slug || slug.startsWith("csp-")) return false;
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

export function countPublicSellerApplicationsToReview(
  applications: Array<{ partnerStatus: string | null }>,
): number {
  return applications.filter((row) => publicSellerApplicationNeedsReview(row.partnerStatus)).length;
}

const CSP_PENDING = new Set(["registered", "under_review", "needs_information"]);

/**
 * One pending review per application. Public applications and CSP rows for the
 * same person are not added together.
 */
const PROGRAM_APPROVED_COUNT = new Set(["approved", "certified", "active", "in_academy"]);

export function publicSellerCountsAsApproved(status: string | null | undefined): boolean {
  return PROGRAM_APPROVED_COUNT.has((status ?? "").trim().toLowerCase());
}

/**
 * Approved sellers include approved, in-academy, certified, and active.
 * Public applications and CSP rows for the same person are not added together.
 * `null` means the count cannot be proven yet.
 */
export function countDedupedApprovedSellers(input: {
  publicApplications: Array<{ partnerStatus: string | null; email?: string | null }> | null;
  cspPartners: Array<{ status: string | null; email?: string | null }> | null;
  cspApprovedCount: number | null;
}): number | null {
  if (!input.publicApplications) {
    return input.cspApprovedCount;
  }
  const publicApproved = input.publicApplications.filter((row) =>
    publicSellerCountsAsApproved(row.partnerStatus),
  );
  const publicEmails = new Set(
    publicApproved
      .map((row) => row.email?.trim().toLowerCase() ?? "")
      .filter(Boolean),
  );
  if (!input.cspPartners) {
    if (input.cspApprovedCount == null) return publicApproved.length;
    return Math.max(publicApproved.length, input.cspApprovedCount);
  }
  const cspOnlyApproved = input.cspPartners.filter((row) => {
    if (!publicSellerCountsAsApproved(row.status)) return false;
    const email = row.email?.trim().toLowerCase() ?? "";
    return !email || !publicEmails.has(email);
  }).length;
  return publicApproved.length + cspOnlyApproved;
}

export function countDedupedSellerApplicationsToReview(input: {
  publicApplications: Array<{ partnerStatus: string | null; email?: string | null }>;
  cspPartners: Array<{ status: string | null; email?: string | null }> | null;
  cspPendingCount: number;
}): number {
  const publicPending = input.publicApplications.filter((row) =>
    publicSellerApplicationNeedsReview(row.partnerStatus),
  );
  const publicEmails = new Set(
    publicPending
      .map((row) => row.email?.trim().toLowerCase() ?? "")
      .filter(Boolean),
  );
  if (!input.cspPartners) {
    return Math.max(publicPending.length, input.cspPendingCount);
  }
  const cspOnlyPending = input.cspPartners.filter((row) => {
    const status = (row.status ?? "").trim().toLowerCase();
    if (!CSP_PENDING.has(status)) return false;
    const email = row.email?.trim().toLowerCase() ?? "";
    return !email || !publicEmails.has(email);
  }).length;
  return publicPending.length + cspOnlyPending;
}

export function publicSellerApplicationDetailHref(profileId: string): string {
  return `/platform/sellers/applications/${encodeURIComponent(profileId)}`;
}

export function derivedPublicSellerApplicationRef(profileId: string): string {
  return `SEL-${profileId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}
