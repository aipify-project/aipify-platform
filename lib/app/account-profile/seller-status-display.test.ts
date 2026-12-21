import assert from "node:assert/strict";
import { buildAccountProfileView } from "./view-model";
import {
  profileSellerApprovedTraining,
  profileSellerCertificationLabel,
  profileSellerStatusLabel,
} from "./seller-status-display";
import type { AccountProfileLabels } from "./labels";

const labels = {
  unavailable: "Unavailable",
  applicationUnderReview: "Application under review",
  approvedCertificationRequired: "Approved – certification required",
  sellerStatusCertified: "Certified",
  sellerCertificationRemaining: "Remaining",
  sellerCertificationComplete: "Complete",
  sellerStatuses: {
    pending: "Application under review",
    under_review: "Application under review",
    approved: "Approved",
    certified: "Certified",
    rejected: "Rejected",
  },
} as unknown as AccountProfileLabels;

const pendingView = buildAccountProfileView({
  user: {
    id: "u1",
    auth_user_id: "a1",
    company_id: "c1",
    full_name: "Ada Lovelace",
    role: "owner",
    created_at: "2026-01-15T10:00:00.000Z",
  },
  loginEmail: "ada@example.com",
  avatarUrl: null,
  context: null,
  canOpenCompanySettings: false,
  sellerApplicant: true,
  sellerPendingReview: true,
  sellerStatus: "pending",
  sellerCertification: "pending",
});

assert.equal(profileSellerStatusLabel(pendingView, labels), "Application under review");
assert.equal(profileSellerCertificationLabel(pendingView, labels), "Remaining");
assert.equal(profileSellerApprovedTraining(pendingView), false);

const approvedView = buildAccountProfileView({
  user: pendingView.fullName.value
    ? {
        id: "u1",
        auth_user_id: "a1",
        company_id: "c1",
        full_name: "Ada Lovelace",
        role: "owner",
        created_at: "2026-01-15T10:00:00.000Z",
      }
    : null,
  loginEmail: "ada@example.com",
  avatarUrl: null,
  context: null,
  canOpenCompanySettings: false,
  sellerApplicant: true,
  sellerPendingReview: false,
  sellerStatus: "approved",
  sellerCertification: "pending",
});

assert.equal(profileSellerApprovedTraining(approvedView), true);
assert.equal(profileSellerStatusLabel(approvedView, labels), "Approved – certification required");
assert.equal(profileSellerCertificationLabel(approvedView, labels), "Remaining");
assert.notEqual(profileSellerStatusLabel(approvedView, labels), "approved");
assert.notEqual(profileSellerCertificationLabel(approvedView, labels), "pending");

const certifiedView = buildAccountProfileView({
  user: {
    id: "u1",
    auth_user_id: "a1",
    company_id: "c1",
    full_name: "Ada Lovelace",
    role: "owner",
    created_at: "2026-01-15T10:00:00.000Z",
  },
  loginEmail: "ada@example.com",
  avatarUrl: null,
  context: null,
  canOpenCompanySettings: false,
  sellerApplicant: true,
  sellerPendingReview: false,
  sellerStatus: "certified",
  sellerCertification: "certified",
});

assert.equal(profileSellerApprovedTraining(certifiedView), false);
assert.equal(profileSellerStatusLabel(certifiedView, labels), "Certified");
assert.equal(profileSellerCertificationLabel(certifiedView, labels), "Complete");

console.log("seller-status-display.test.ts: ok");
