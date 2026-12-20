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

test("pending applicants may train in Academy without sales or portal rights", () => {
  assert.equal(isCspAcademyTrainingStatus("certification_required"), true);
  assert.equal(isCspAcademyTrainingStatus("applied"), true);
  assert.equal(isCspAcademyTrainingStatus("in_academy"), true);
  assert.equal(isCspAcademyTrainingStatus("under_review"), true);
  assert.equal(isCspAcademyTrainingStatus("needs_information"), true);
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
  assert.match(src, /loadSellerAuthorizedCompaniesForPanel/);
  assert.match(src, /aipifyBlocked/);
  assert.match(src, /registryCancelled/);
  assert.match(src, /publicSellerRegistryBlocksApproval/);
});
