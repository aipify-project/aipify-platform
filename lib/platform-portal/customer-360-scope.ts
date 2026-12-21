/**
 * Customer 360 scoped reads — memberships, product rights, merchant program, support.
 * Derived from Core. Not a parallel registry.
 */

import {
  publicSellerApplicationNeedsReview,
  publicSellerCertificationComplete,
  publicSellerProgramApproved,
} from "@/lib/platform/public-seller-application-review";

export type CustomerMembershipRow = {
  userId: string;
  displayName: string | null;
  role: string | null;
  organizationRole: string | null;
  status: string | null;
  accountStatus: string | null;
  organizationStatus: string | null;
  joinedAt: string | null;
  lastLoginAt: string | null;
};

export type CustomerMembershipSummary = {
  readState: "ready" | "unavailable";
  registeredCount: number | null;
  activeCount: number | null;
  members: CustomerMembershipRow[];
};

export type CustomerPersonalSellerScope = {
  readState: "ready" | "unavailable" | "none";
  profileId: string | null;
  applicationReference: string | null;
  partnerStatus: string | null;
  certificationStatus: string | null;
};

export type CustomerSalesPartnerScope = {
  readState: "ready" | "unavailable" | "not_licensed";
  status: string | null;
  source: string | null;
  licenseLevelKey: string | null;
  maxActiveSellers: number | null;
  activeSellerCount: number | null;
  expiresAt: string | null;
  programStatus: string | null;
  memberships: Array<{
    membershipId: string;
    role: string | null;
    status: string | null;
  }>;
};

export type CustomerSupportCaseRow = {
  id: string;
  title: string;
  status: string;
  priority: string | null;
  category: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  assigned: boolean;
};

export type CustomerSupportScope = {
  readState: "ready" | "unavailable";
  openCount: number | null;
  totalCount: number | null;
  cases: CustomerSupportCaseRow[];
};

export type CustomerModuleGrant = {
  moduleKey: string;
  licensed: boolean;
  activatedAt: string | null;
  expiresAt: string | null;
  lifetime: boolean | null;
  licenseType: string | null;
  capacity: number | null;
};

export type CustomerProductScope = {
  readState: "ready" | "unavailable";
  productKeys: string[];
  licensedModuleKeys: string[];
  moduleGrants: CustomerModuleGrant[];
};

export type CustomerSalesRow = {
  id: string;
  kind: "registration" | "qualified_sale" | "commission" | "merchant_sale" | "merchant_settlement";
  partnerName: string | null;
  productKey: string | null;
  status: string | null;
  occurredAt: string | null;
  amount: number | null;
  currency: string | null;
};

export type CustomerSalesScope = {
  readState: "ready" | "unavailable";
  attributed: boolean;
  acquisitionCount: number | null;
  qualifiedSaleCount: number | null;
  merchantSaleCount: number | null;
  merchantSettlementCount: number | null;
  rows: CustomerSalesRow[];
};

const OPEN_SUPPORT = new Set([
  "new",
  "open",
  "in_progress",
  "in_review",
  "waiting_for_customer",
  "waiting_for_aipify",
  "waiting_internal",
  "reopened",
]);

export function isOpenSupportStatus(status: string | null | undefined): boolean {
  return OPEN_SUPPORT.has((status ?? "").trim().toLowerCase());
}

export function mapScopeStatusLabel(
  value: string | null | undefined,
  labels: Record<string, string>,
  fallback: string,
): string {
  const key = (value ?? "").trim().toLowerCase();
  if (!key) return fallback;
  return labels[key] ?? labels[value ?? ""] ?? fallback;
}

/**
 * Customer 360 seller status.
 * Public signup stores `certification_required` before Platform approval, so that value
 * stays on awaiting review. Approved sellers without completed certification use
 * Approved – certification required. Missing certification is not invented.
 */
export function customer360PersonalSellerStatusKey(
  partnerStatus: string | null | undefined,
  certificationStatus: string | null | undefined,
): string | null {
  const partner = (partnerStatus ?? "").trim().toLowerCase();
  if (!partner) return null;
  if (partner === "certification_required" || partner === "applied") return "pending";
  if (publicSellerApplicationNeedsReview(partner)) return partner;
  const certification = (certificationStatus ?? "").trim().toLowerCase();
  if (
    (publicSellerProgramApproved(partner) || partner === "in_academy") &&
    certification &&
    !publicSellerCertificationComplete(certification)
  ) {
    return "certification_required";
  }
  return partner;
}

export function unavailableMembershipSummary(): CustomerMembershipSummary {
  return { readState: "unavailable", registeredCount: null, activeCount: null, members: [] };
}

export function unavailablePersonalSellerScope(): CustomerPersonalSellerScope {
  return {
    readState: "unavailable",
    profileId: null,
    applicationReference: null,
    partnerStatus: null,
    certificationStatus: null,
  };
}

export function unavailableSalesPartnerScope(): CustomerSalesPartnerScope {
  return {
    readState: "unavailable",
    status: null,
    source: null,
    licenseLevelKey: null,
    maxActiveSellers: null,
    activeSellerCount: null,
    expiresAt: null,
    programStatus: null,
    memberships: [],
  };
}

export function unavailableSupportScope(): CustomerSupportScope {
  return { readState: "unavailable", openCount: null, totalCount: null, cases: [] };
}

export function unavailableProductScope(): CustomerProductScope {
  return { readState: "unavailable", productKeys: [], licensedModuleKeys: [], moduleGrants: [] };
}

export function unavailableSalesScope(): CustomerSalesScope {
  return {
    readState: "unavailable",
    attributed: false,
    acquisitionCount: null,
    qualifiedSaleCount: null,
    merchantSaleCount: null,
    merchantSettlementCount: null,
    rows: [],
  };
}
