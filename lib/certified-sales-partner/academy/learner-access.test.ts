import assert from "node:assert/strict";
import test from "node:test";
import {
  isCspAcademyBlockedStatus,
  isCspAcademyTrainingStatus,
} from "./learner-access";
import { isCspPublicSellingStatus } from "../public-csp-referral-status";
import { isCspPartnerPortalStatusAllowed } from "../partner-access";

test("pending applicants may train in Academy without sales or portal rights", () => {
  assert.equal(isCspAcademyTrainingStatus("certification_required"), true);
  assert.equal(isCspAcademyTrainingStatus("applied"), true);
  assert.equal(isCspAcademyTrainingStatus("in_academy"), true);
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
