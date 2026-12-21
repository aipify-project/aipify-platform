import type { PublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import {
  publicSellerCertificationComplete,
  publicSellerProgramApproved,
  publicSellerSalesRightsGranted,
} from "@/lib/platform/public-seller-application-review";
import {
  publicSellerBlockedStatus,
  publicSellerPendingReview,
} from "@/lib/sales-partner-commercial-product/seller-application-panel-model";

export type PersonalSellerJourneyStage =
  | "none"
  | "pending"
  | "approved_training"
  | "certified"
  | "blocked";

export type PersonalSellerJourney = {
  stage: PersonalSellerJourneyStage;
  partnerStatus: string | null;
  certificationStatus: string | null;
  fullName: string | null;
  recruiterName: string | null;
  applicationReference: string | null;
  trainingProgressPct: number | null;
  salesRightsOpen: boolean;
};

const EMPTY_JOURNEY: PersonalSellerJourney = {
  stage: "none",
  partnerStatus: null,
  certificationStatus: null,
  fullName: null,
  recruiterName: null,
  applicationReference: null,
  trainingProgressPct: null,
  salesRightsOpen: false,
};

export function resolvePersonalSellerJourney(
  profile: PublicSellerCanonicalProfile | null | undefined,
  recruiterName?: string | null,
): PersonalSellerJourney {
  if (!profile) return EMPTY_JOURNEY;

  const partnerStatus = profile.partnerStatus;
  const certificationStatus = profile.certificationStatus;
  const salesRightsOpen = publicSellerSalesRightsGranted(partnerStatus, certificationStatus);
  let stage: PersonalSellerJourneyStage = "pending";
  if (publicSellerBlockedStatus(profile)) {
    stage = "blocked";
  } else if (publicSellerPendingReview(profile)) {
    stage = "pending";
  } else if (salesRightsOpen) {
    stage = "certified";
  } else if (
    publicSellerProgramApproved(partnerStatus) ||
    (partnerStatus ?? "").trim().toLowerCase() === "in_academy"
  ) {
    stage = "approved_training";
  }

  return {
    stage,
    partnerStatus,
    certificationStatus,
    fullName: profile.fullName,
    recruiterName: recruiterName?.trim() || null,
    applicationReference: profile.applicationReference,
    trainingProgressPct: profile.trainingProgressPct,
    salesRightsOpen,
  };
}

export function personalSellerJourneyActive(stage: PersonalSellerJourneyStage): boolean {
  return stage !== "none";
}

export function personalSellerNeedsTraining(stage: PersonalSellerJourneyStage): boolean {
  return stage === "approved_training";
}

export function personalSellerCertificationComplete(status: string | null | undefined): boolean {
  return publicSellerCertificationComplete(status);
}
