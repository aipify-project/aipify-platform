import type { AccountProfileLabels } from "./labels";
import type { AccountProfileView } from "./types";

const CERTIFICATION_COMPLETE = new Set(["passed", "certified", "verified"]);
const APPROVED_TRAINING = new Set(["approved", "active", "in_academy"]);

export function sellerCertificationComplete(status: string | null | undefined): boolean {
  return CERTIFICATION_COMPLETE.has((status ?? "").trim().toLowerCase());
}

export function profileSellerApprovedTraining(view: AccountProfileView): boolean {
  if (!view.sellerApplicant || view.sellerPendingReview) return false;
  const status = (view.relationship.sellerStatus.value ?? "").trim().toLowerCase();
  return APPROVED_TRAINING.has(status) && !sellerCertificationComplete(view.relationship.sellerCertification.value);
}

export function profileSellerStatusLabel(
  view: AccountProfileView,
  labels: AccountProfileLabels,
): string {
  if (view.sellerPendingReview) return labels.applicationUnderReview;
  const status = (view.relationship.sellerStatus.value ?? "").trim().toLowerCase();
  if (!status) return labels.unavailable;
  if (profileSellerApprovedTraining(view)) return labels.approvedCertificationRequired;
  if (status === "certified" || sellerCertificationComplete(view.relationship.sellerCertification.value)) {
    return labels.sellerStatusCertified;
  }
  return labels.sellerStatuses[status] ?? labels.unavailable;
}

export function profileSellerCertificationLabel(
  view: AccountProfileView,
  labels: AccountProfileLabels,
): string {
  const cert = (view.relationship.sellerCertification.value ?? "").trim().toLowerCase();
  if (!cert) return labels.unavailable;
  if (sellerCertificationComplete(cert)) return labels.sellerCertificationComplete;
  return labels.sellerCertificationRemaining;
}
