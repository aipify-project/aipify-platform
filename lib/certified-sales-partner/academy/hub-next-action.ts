const PENDING_STATUSES = new Set([
  "applied",
  "pending",
  "certification_required",
  "under_review",
  "needs_information",
  "in_academy",
]);

const APPROVED_STATUSES = new Set(["approved", "active", "certified"]);

export type AcademyHubNextAction =
  | "pendingApplication"
  | "approvedNeedCert"
  | "passedPendingApproval"
  | "certifiedSalesPendingAccess"
  | "readyToSell"
  | null;

export function resolveAcademyHubNextAction(input: {
  partnerStatus?: string | null;
  passedCount: number;
  salesRightsGranted: boolean;
}): AcademyHubNextAction {
  const status = String(input.partnerStatus ?? "").trim().toLowerCase();
  if (PENDING_STATUSES.has(status) && input.passedCount <= 0) return "pendingApplication";
  if (PENDING_STATUSES.has(status) && input.passedCount > 0) return "passedPendingApproval";
  if (APPROVED_STATUSES.has(status) && input.passedCount <= 0) return "approvedNeedCert";
  if (input.salesRightsGranted) return "readyToSell";
  if (APPROVED_STATUSES.has(status) && input.passedCount > 0) return "certifiedSalesPendingAccess";
  return null;
}

export function academyHubPassedPendingApproval(partnerStatus?: string | null): boolean {
  return PENDING_STATUSES.has(String(partnerStatus ?? "").trim().toLowerCase());
}
