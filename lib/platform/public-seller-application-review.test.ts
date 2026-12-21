import assert from "node:assert/strict";
import test from "node:test";
import {
  countDedupedApprovedSellers,
  countDedupedSellerApplicationsToReview,
  countPublicSellerApplicationsToReview,
  publicSellerApplicationNeedsReview,
  publicSellerRegistryBlocksApproval,
  publicSellerProductSalesRightsGranted,
  publicSellerSalesRightsGranted,
} from "./public-seller-application-review";

test("undecided public applications stay in the review queue even when certification is pending", () => {
  assert.equal(publicSellerApplicationNeedsReview("certification_required"), true);
  assert.equal(publicSellerApplicationNeedsReview("under_review"), true);
  assert.equal(publicSellerApplicationNeedsReview("approved"), false);
  assert.equal(
    countPublicSellerApplicationsToReview([
      { partnerStatus: "certification_required" },
      { partnerStatus: "approved" },
    ]),
    1,
  );
});

test("pending review count does not add the same public application and CSP row twice", () => {
  assert.equal(
    countDedupedSellerApplicationsToReview({
      publicApplications: [{ partnerStatus: "certification_required", email: "seller@example.com" }],
      cspPartners: [{ status: "under_review", email: "seller@example.com" }],
      cspPendingCount: 1,
    }),
    1,
  );
  assert.equal(
    countDedupedSellerApplicationsToReview({
      publicApplications: [{ partnerStatus: "certification_required", email: "seller@example.com" }],
      cspPartners: [{ status: "under_review", email: "other@example.com" }],
      cspPendingCount: 1,
    }),
    2,
  );
});

test("approved seller count includes approved noncertified and does not double-count CSP mirrors", () => {
  assert.equal(
    countDedupedApprovedSellers({
      publicApplications: [
        { partnerStatus: "approved", email: "seller@example.com" },
        { partnerStatus: "suspended", email: "other@example.com" },
      ],
      cspPartners: [
        { status: "approved", email: "seller@example.com" },
        { status: "under_review", email: "third@example.com" },
      ],
      cspApprovedCount: 0,
    }),
    1,
  );
  assert.equal(
    countDedupedApprovedSellers({
      publicApplications: [{ partnerStatus: "approved", email: "seller@example.com" }],
      cspPartners: null,
      cspApprovedCount: 0,
    }),
    1,
  );
  assert.equal(
    countDedupedApprovedSellers({
      publicApplications: null,
      cspPartners: null,
      cspApprovedCount: null,
    }),
    null,
  );
});

test("sales rights stay closed until both approval and certification are present", () => {
  assert.equal(publicSellerSalesRightsGranted("certification_required", "pending"), false);
  assert.equal(publicSellerSalesRightsGranted("approved", "pending"), false);
  assert.equal(publicSellerSalesRightsGranted("certification_required", "certified"), false);
  assert.equal(publicSellerSalesRightsGranted("certified", "pending"), false);
  assert.equal(publicSellerSalesRightsGranted("approved", "certified"), true);
  assert.equal(publicSellerSalesRightsGranted("approved", "passed"), true);
  assert.equal(publicSellerSalesRightsGranted("certified", "passed"), true);
  assert.equal(publicSellerSalesRightsGranted("approved", "expired"), false);
  assert.equal(publicSellerSalesRightsGranted("approved", "revoked"), false);
  assert.equal(publicSellerSalesRightsGranted("suspended", "certified"), false);
});

test("product sales rights open only after approval, certification, selling CSP, and a passed product certificate, regardless of order", () => {
  const closed = {
    partnerStatus: "approved",
    certificationStatus: "pending",
    cspStatus: "active",
    productCertificationStatus: "passed",
  };
  assert.equal(publicSellerProductSalesRightsGranted(closed), false);
  assert.equal(
    publicSellerProductSalesRightsGranted({
      partnerStatus: "certification_required",
      certificationStatus: "passed",
      cspStatus: "active",
      productCertificationStatus: "passed",
    }),
    false,
  );
  assert.equal(
    publicSellerProductSalesRightsGranted({
      partnerStatus: "approved",
      certificationStatus: "passed",
      cspStatus: "under_review",
      productCertificationStatus: "passed",
    }),
    false,
  );
  assert.equal(
    publicSellerProductSalesRightsGranted({
      partnerStatus: "approved",
      certificationStatus: "passed",
      cspStatus: "active",
      productCertificationStatus: "pending",
    }),
    false,
  );
  assert.equal(
    publicSellerProductSalesRightsGranted({
      partnerStatus: "approved",
      certificationStatus: "passed",
      cspStatus: "active",
      productCertificationStatus: "passed",
    }),
    true,
  );
  assert.equal(
    publicSellerProductSalesRightsGranted({
      partnerStatus: "approved",
      certificationStatus: "certified",
      cspStatus: "certified",
      productCertificationStatus: "passed",
    }),
    true,
  );
});

test("cancelled, archived, suspended, deleted, or removed registry records block approval", () => {
  assert.equal(publicSellerRegistryBlocksApproval("cancelled", false), true);
  assert.equal(publicSellerRegistryBlocksApproval("archived", false), true);
  assert.equal(publicSellerRegistryBlocksApproval("suspended", false), true);
  assert.equal(publicSellerRegistryBlocksApproval("deleted", false), true);
  assert.equal(publicSellerRegistryBlocksApproval("active", true), true);
  assert.equal(publicSellerRegistryBlocksApproval("active", false), false);
});
