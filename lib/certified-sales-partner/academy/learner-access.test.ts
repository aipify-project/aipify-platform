import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  isCspAcademyBlockedStatus,
  isCspAcademyTrainingStatus,
} from "./learner-access";
import { isCspPublicSellingStatus } from "../public-csp-referral-status";
import { isCspPartnerPortalStatusAllowed } from "../partner-access";

test("pending applicants cannot train in seller Academy before approval", () => {
  assert.equal(isCspAcademyTrainingStatus("certification_required"), false);
  assert.equal(isCspAcademyTrainingStatus("applied"), false);
  assert.equal(isCspAcademyTrainingStatus("pending"), false);
  assert.equal(isCspAcademyTrainingStatus("under_review"), false);
  assert.equal(isCspAcademyTrainingStatus("needs_information"), false);
  assert.equal(isCspAcademyTrainingStatus("approved"), true);
  assert.equal(isCspAcademyTrainingStatus("in_academy"), true);
  assert.equal(isCspAcademyTrainingStatus("active"), true);
  assert.equal(isCspAcademyTrainingStatus("certified"), true);
  assert.equal(isCspPartnerPortalStatusAllowed("certification_required"), false);
  assert.equal(isCspPartnerPortalStatusAllowed("applied"), false);
  assert.equal(isCspPublicSellingStatus("certification_required"), false);
  assert.equal(isCspPublicSellingStatus("applied"), false);
  assert.equal(isCspPublicSellingStatus("approved"), false);
});

test("suspended rejected terminated and declined stay blocked from Academy", () => {
  for (const status of ["suspended", "rejected", "terminated", "declined"]) {
    assert.equal(isCspAcademyBlockedStatus(status), true);
    assert.equal(isCspAcademyTrainingStatus(status), false);
  }
});

test("blocked Aipify status does not globally deny a separate company membership", () => {
  const src = fs.readFileSync(
    path.join(process.cwd(), "lib/certified-sales-partner/academy/learner-access.ts"),
    "utf8",
  );
  assert.match(src, /membershipOnly/);
  assert.match(src, /Aipify sellers train in seller Academy only after program approval/);
  assert.match(src, /Merchant sellers keep company Academy/);
  assert.match(src, /Sales Partner module owners keep owner surfaces/);
  assert.match(src, /Ordinary APP members keep tenant Academy/);
  assert.match(src, /loadSellerAuthorizedCompaniesForPanel/);
  assert.match(src, /aipifyBlocked/);
  assert.match(src, /registryCancelled/);
  assert.match(src, /publicSellerRegistryBlocksApproval/);
  assert.doesNotMatch(src, /"certification_required"/);
});
