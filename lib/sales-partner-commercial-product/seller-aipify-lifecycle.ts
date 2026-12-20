/**
 * Aipify seller lifecycle for Seller Panel recruitment / catalog gates.
 * Uses existing CSP partner statuses — no parallel enrollment system.
 */

import { CSP_LINK_ELIGIBLE_PARTNER_STATUSES } from "@/lib/certified-sales-partner/partner-overview";
import { CANONICAL_SELLER_APPLY_HREF } from "@/lib/sales-partner-commercial-product/pending-seller-route-access";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";

export type SellerAipifyLifecycleState =
  | "not_applied"
  | "application_pending"
  | "approved_not_certified"
  | "fully_eligible"
  | "suspended_or_revoked"
  /** Core/session transport failure — never present as missing application. */
  | "temporarily_unavailable";

const PENDING_STATUSES = new Set([
  "registered",
  "under_review",
  "needs_information",
  "pending",
  "applied",
  "certification_required",
]);

const APPROVED_NOT_CERT_STATUSES = new Set(["approved", "in_academy"]);

const FULLY_ELIGIBLE_STATUSES = new Set(["active", "certified"]);

const SUSPENDED_STATUSES = new Set(["suspended", "rejected", "revoked", "inactive"]);

/**
 * Map Core partner status (+ optional product certification) to panel lifecycle.
 * Missing partner → not_applied (show recruitment). Never auto-enroll.
 */
export function resolveSellerAipifyLifecycle(input: {
  partnerStatus: string | null;
  /** True when at least one SALE product allows promote / copy-link. */
  hasEligibleProductLink?: boolean;
}): SellerAipifyLifecycleState {
  const status = (input.partnerStatus ?? "").trim().toLowerCase();
  if (!status) return "not_applied";
  if (SUSPENDED_STATUSES.has(status)) return "suspended_or_revoked";
  if (FULLY_ELIGIBLE_STATUSES.has(status)) return "fully_eligible";
  if (APPROVED_NOT_CERT_STATUSES.has(status)) {
    if (input.hasEligibleProductLink === true) return "fully_eligible";
    return "approved_not_certified";
  }
  if (PENDING_STATUSES.has(status)) return "application_pending";
  if ((CSP_LINK_ELIGIBLE_PARTNER_STATUSES as readonly string[]).includes(status)) {
    return input.hasEligibleProductLink === true ? "fully_eligible" : "approved_not_certified";
  }
  return "not_applied";
}

export function sellerAipifyShowsRecruitment(
  state: SellerAipifyLifecycleState,
): boolean {
  return state === "not_applied";
}

export function sellerAipifyShowsPending(
  state: SellerAipifyLifecycleState,
): boolean {
  return state === "application_pending";
}

export function sellerAipifyShowsTemporaryUnavailable(
  state: SellerAipifyLifecycleState,
): boolean {
  return state === "temporarily_unavailable";
}

export function sellerAipifyCanShowCommission(
  state: SellerAipifyLifecycleState,
): boolean {
  return state === "fully_eligible" || state === "approved_not_certified";
}

/** Existing authenticated application destination — never a decorative dead button. */
export const SELLER_AIPIFY_APPLY_HREF = `/login?portal=partner&next=${encodeURIComponent(CANONICAL_SELLER_APPLY_HREF)}`;

export const SELLER_AIPIFY_ACADEMY_HREF = FOUNDATION_NAV_BINDINGS.salesPartnerAcademy;
