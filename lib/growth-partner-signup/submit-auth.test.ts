import assert from "node:assert/strict";
import {
  formatOnboardingThanks,
  isSellerSignupAuthError,
  remainingSellerOnboardingWaitMs,
  resolveSellerOnboardingContinueHref,
  sellerApplicantFirstName,
} from "./submit-auth";
import { resolvePublicSellerApplicationReference } from "./application-reference";
import { resolvePostRegistrationContinueHref } from "@/lib/registration/post-registration-continue";

assert.equal(sellerApplicantFirstName("Ada Lovelace"), "Ada");
assert.equal(sellerApplicantFirstName("  "), "");
assert.equal(formatOnboardingThanks("Takk, {firstName}!", "Takk!", "Ada"), "Takk, Ada!");
assert.equal(formatOnboardingThanks("Takk, {firstName}!", "Takk!", ""), "Takk!");
assert.equal(
  resolveSellerOnboardingContinueHref("/app/growth-partner", "aipify.ai"),
  "https://app.aipify.ai/app/sales-partner",
);
assert.equal(
  resolveSellerOnboardingContinueHref("/app/growth-partner", "app.aipify.ai"),
  "/app/sales-partner",
);
assert.equal(
  resolveSellerOnboardingContinueHref("/app/growth-partner", "aipify.ai", "no"),
  "https://app.aipify.ai/app/sales-partner?lang=no",
);
assert.equal(isSellerSignupAuthError("Authentication required"), true);
assert.equal(isSellerSignupAuthError("Something went wrong. Please try again."), false);
assert.equal(
  isSellerSignupAuthError("An account with this email already exists. Sign in with your password to continue this application."),
  false,
);
assert.equal(remainingSellerOnboardingWaitMs(1_000, 1_000), 15_000);
assert.equal(remainingSellerOnboardingWaitMs(1_000, 20_000), 0);
assert.equal(resolvePostRegistrationContinueHref("/app", "aipify.ai"), "https://app.aipify.ai/app");
assert.equal(resolvePostRegistrationContinueHref("/app", "app.aipify.ai"), "/app");
assert.equal(
  resolvePublicSellerApplicationReference({ customerNumber: "AIP-000099", profileId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" }),
  "AIP-000099",
);
assert.equal(
  resolvePublicSellerApplicationReference({ profileId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" }),
  "SEL-AAAAAAAA",
);

console.log("submit-auth.test.ts: ok");
