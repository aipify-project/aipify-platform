import assert from "node:assert/strict";
import test from "node:test";
import { academyHubPassedPendingApproval, resolveAcademyHubNextAction } from "./hub-next-action";

test("pending applicants see review copy, then passed-waiting-for-approval after a pass", () => {
  assert.equal(
    resolveAcademyHubNextAction({
      partnerStatus: "certification_required",
      passedCount: 0,
      salesRightsGranted: false,
    }),
    "pendingApplication",
  );
  assert.equal(
    resolveAcademyHubNextAction({
      partnerStatus: "under_review",
      passedCount: 1,
      salesRightsGranted: false,
    }),
    "passedPendingApproval",
  );
  assert.equal(academyHubPassedPendingApproval("certification_required"), true);
});

test("approval and certification stay independent and sales stay closed until both gates", () => {
  assert.equal(
    resolveAcademyHubNextAction({
      partnerStatus: "approved",
      passedCount: 0,
      salesRightsGranted: false,
    }),
    "approvedNeedCert",
  );
  assert.equal(
    resolveAcademyHubNextAction({
      partnerStatus: "approved",
      passedCount: 1,
      salesRightsGranted: false,
    }),
    "certifiedSalesPendingAccess",
  );
  assert.equal(
    resolveAcademyHubNextAction({
      partnerStatus: "approved",
      passedCount: 1,
      salesRightsGranted: true,
    }),
    "readyToSell",
  );
});
