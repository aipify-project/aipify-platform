import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { publicSellerDecisionEmailKind } from "./decision-email-kind";

test("decision mail kinds map only committed applicant-facing statuses", () => {
  assert.equal(publicSellerDecisionEmailKind("approved"), "application_approved");
  assert.equal(publicSellerDecisionEmailKind("rejected"), "application_rejected");
  assert.equal(publicSellerDecisionEmailKind("needs_information"), "needs_information");
  assert.equal(publicSellerDecisionEmailKind("suspended"), "application_suspended");
  assert.equal(publicSellerDecisionEmailKind("approved", "suspended"), "application_reactivated");
  assert.equal(publicSellerDecisionEmailKind("approved"), "application_approved");
  assert.equal(publicSellerDecisionEmailKind("under_review"), null);
});

test("platform decide route sends decision mail only after a committed transition", () => {
  const decide = readFileSync(
    join(process.cwd(), "app/api/platform/sellers/public-applications/decide/route.ts"),
    "utf8",
  );
  assert.match(decide, /deliverPublicSellerDecisionEmail/);
  assert.match(decide, /row\.ok !== true/);
  assert.match(decide, /previousStatus/);
  assert.doesNotMatch(decide, /last_decision_reason|lastDecisionReason/);
});

test("decision mail loads recipient locale instead of a silent English fallback", () => {
  const source = readFileSync(
    join(process.cwd(), "lib/growth-partner-signup/decision-email.ts"),
    "utf8",
  );
  assert.match(source, /loadPublicSellerDecisionEmailLocale/);
  assert.doesNotMatch(source, /preferredLocale \?\? "en"/);
});
