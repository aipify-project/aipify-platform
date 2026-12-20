import {
  publicSellerProgramApproved,
  publicSellerRegistryBlocksApproval,
} from "@/lib/platform/public-seller-application-review";

const BLOCKED = new Set(["suspended", "rejected", "revoked", "cancelled", "inactive"]);
const REVIEW_DISPLAY_AS_PENDING = new Set(["certification_required", "registered", "applied"]);

export const CANONICAL_SELLER_APPLY_HREF = "/growth-partners#apply";

export type PendingSellerRouteProfile = {
  partnerStatus: string | null;
  organizationId: string | null;
  customerStatus: string | null;
  customerMarkedRemoved: boolean;
};

function pathOnly(pathname: string | null | undefined): string {
  const raw = (pathname ?? "").trim() || "/app/sales-partner";
  const withoutQuery = raw.split("?")[0] ?? raw;
  if (withoutQuery.length > 1 && withoutQuery.endsWith("/")) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery;
}

function registryCancelled(profile: PendingSellerRouteProfile): boolean {
  return Boolean(
    profile.organizationId &&
      publicSellerRegistryBlocksApproval(profile.customerStatus, profile.customerMarkedRemoved),
  );
}

/** Pending public applicants may see status, support, invite accept, and shared notifications. */
export function isPendingSellerSupportPath(pathname: string | null | undefined): boolean {
  const path = pathOnly(pathname);
  if (path === "/app/sales-partner") return true;
  if (path === "/app/sales-partner/notifications") return true;
  if (path === "/app/sales-partner/messages" || path.startsWith("/app/sales-partner/messages/")) return true;
  if (path === "/app/sales-partner/help" || path.startsWith("/app/sales-partner/help/")) return true;
  if (path === "/app/sales-partner/invite" || path.startsWith("/app/sales-partner/invite/")) return true;
  return false;
}

export function publicSellerAwaitingProgramDecision(profile: PendingSellerRouteProfile): boolean {
  if (registryCancelled(profile)) return false;
  const status = (profile.partnerStatus ?? "").trim().toLowerCase();
  if (BLOCKED.has(status)) return false;
  if (status === "in_academy") return false;
  return !publicSellerProgramApproved(status);
}

export function pendingSellerOperationalRouteLocked(
  pathname: string | null | undefined,
  profile: PendingSellerRouteProfile | null,
): boolean {
  if (!profile) return false;
  return publicSellerAwaitingProgramDecision(profile) && !isPendingSellerSupportPath(pathname);
}

/** Public signup stores certification_required before Platform approval. */
export function sellerApplicationVisibleStatusKey(status: string | null | undefined): string {
  const value = (status ?? "pending").trim().toLowerCase() || "pending";
  return REVIEW_DISPLAY_AS_PENDING.has(value) ? "pending" : value;
}

/** Pending review uses the same customer label as profile and sidebar. */
export function sellerApplicationDisplayStatusLabel(
  statusKey: string,
  t: (key: string) => string,
): string {
  if (statusKey === "pending" || statusKey === "under_review") {
    const underReview = t("customerApp.portalStructure.accountProfile.applicationUnderReview");
    if (!underReview.startsWith("customerApp.")) return underReview;
  }
  const statusLabel = t(`customerApp.portalStructure.sellerApplication.statuses.${statusKey}`);
  if (!statusLabel.startsWith("customerApp.")) return statusLabel;
  return t("customerApp.portalStructure.accountProfile.applicationUnderReview");
}
