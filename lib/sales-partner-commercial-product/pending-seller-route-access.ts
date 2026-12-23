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

const PENDING_HELP_OPERATIONAL_SECTION_IDS = new Set([
  "academy",
  "salesLinks",
  "payouts",
  "materials",
]);

const PENDING_HELP_OPEN_GETTING_STARTED_STEPS = new Set(["identity", "payout"]);

/** Pending public applicants may see status, support, invite accept, and shared notifications. */
export function isPendingSellerSupportPath(pathname: string | null | undefined): boolean {
  const path = pathOnly(pathname);
  if (path === "/app/sales-partner") return true;
  if (path === "/app/sales-partner/notifications") return true;
  if (path === "/app/sales-partner/messages" || path.startsWith("/app/sales-partner/messages/")) return true;
  if (path === "/app/sales-partner/help" || path.startsWith("/app/sales-partner/help/")) return true;
  if (path === "/app/sales-partner/invite" || path.startsWith("/app/sales-partner/invite/")) return true;
  if (path === "/app/support" || path.startsWith("/app/support/")) return true;
  return false;
}

/** Pending applicants may open the sales guide as learning. Learning does not unlock sales actions. */
export function isPendingSellerLearningPath(pathname: string | null | undefined): boolean {
  return pathOnly(pathname) === "/app/sales-partner/tools";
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
  return (
    publicSellerAwaitingProgramDecision(profile) &&
    !isPendingSellerSupportPath(pathname) &&
    !isPendingSellerLearningPath(pathname)
  );
}

/** Public signup stores certification_required before Platform approval. */
export function sellerApplicationVisibleStatusKey(status: string | null | undefined): string {
  const value = (status ?? "pending").trim().toLowerCase() || "pending";
  return REVIEW_DISPLAY_AS_PENDING.has(value) ? "pending" : value;
}

/** Pending home stays on application status; help, messages, and notices stay readable. */
export function pendingSellerSupportContentPath(pathname: string | null | undefined): boolean {
  const path = pathOnly(pathname);
  return path !== "/app/sales-partner" && isPendingSellerSupportPath(path);
}

/** Pending help may explain later seller steps without offering operational CTAs. */
export function hidePendingSellerHelpOperationalCtas<
  T extends { id: string; href?: string; cta?: string },
>(sections: T[]): T[] {
  return sections.map((section) =>
    PENDING_HELP_OPERATIONAL_SECTION_IDS.has(section.id)
      ? { ...section, href: undefined, cta: undefined }
      : section,
  );
}

export function pendingSellerGettingStartedStepOpen(stepId: string): boolean {
  return PENDING_HELP_OPEN_GETTING_STARTED_STEPS.has(stepId);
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
