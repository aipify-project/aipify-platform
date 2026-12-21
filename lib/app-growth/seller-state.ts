import { growthPartnerSalesRightsGranted } from "@/lib/growth-partner-operations-center/certification-gate";

export type AppGrowthSellerState = "none" | "pending" | "approved" | "certified" | "blocked";

const BLOCKED = new Set(["suspended", "rejected", "revoked", "cancelled", "inactive"]);
const ACADEMY_TRAINING_STATUSES = new Set(["approved", "active", "certified", "in_academy"]);

export function sellerAcademyCtaOpen(input: {
  found?: boolean;
  partnerStatus?: string | null;
}): boolean {
  if (input.found !== true) return false;
  return ACADEMY_TRAINING_STATUSES.has(String(input.partnerStatus ?? "").trim().toLowerCase());
}

export function resolveAppGrowthSellerState(input: {
  found?: boolean;
  partnerStatus?: string | null;
  certificationStatus?: string | null;
}): AppGrowthSellerState {
  if (input.found !== true) return "none";
  const partner = (input.partnerStatus ?? "").trim().toLowerCase();
  if (BLOCKED.has(partner)) return "blocked";
  if (growthPartnerSalesRightsGranted(input.partnerStatus, input.certificationStatus)) {
    return "certified";
  }
  if (ACADEMY_TRAINING_STATUSES.has(partner)) {
    return "approved";
  }
  return "pending";
}
