import assert from "node:assert/strict";
import test from "node:test";
import {
  countPublicSellerApplicationsToReview,
  publicSellerApplicationNeedsReview,
  publicSellerRegistryBlocksApproval,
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

test("cancelled, archived, suspended, deleted, or removed registry records block approval", () => {
  assert.equal(publicSellerRegistryBlocksApproval("cancelled", false), true);
  assert.equal(publicSellerRegistryBlocksApproval("archived", false), true);
  assert.equal(publicSellerRegistryBlocksApproval("suspended", false), true);
  assert.equal(publicSellerRegistryBlocksApproval("deleted", false), true);
  assert.equal(publicSellerRegistryBlocksApproval("active", true), true);
  assert.equal(publicSellerRegistryBlocksApproval("active", false), false);
});
