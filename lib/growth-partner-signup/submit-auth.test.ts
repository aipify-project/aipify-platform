import assert from "node:assert/strict";
import {
  formatOnboardingThanks,
  isSellerSignupAuthError,
  resolveSellerOnboardingContinueHref,
  sellerApplicantFirstName,
} from "./submit-auth";

assert.equal(sellerApplicantFirstName("Ada Lovelace"), "Ada");
assert.equal(sellerApplicantFirstName("  "), "");
assert.equal(formatOnboardingThanks("Takk, {firstName}!", "Takk!", "Ada"), "Takk, Ada!");
assert.equal(formatOnboardingThanks("Takk, {firstName}!", "Takk!", ""), "Takk!");
assert.equal(
  resolveSellerOnboardingContinueHref("/app/growth-partner", "aipify.ai"),
  "https://app.aipify.ai/app/growth-partner",
);
assert.equal(
  resolveSellerOnboardingContinueHref("/app/growth-partner", "app.aipify.ai"),
  "/app/growth-partner",
);
assert.equal(isSellerSignupAuthError("Authentication required"), true);
assert.equal(isSellerSignupAuthError("Something went wrong. Please try again."), false);
assert.equal(
  isSellerSignupAuthError("An account with this email already exists. Sign in with your password to continue this application."),
  false,
);

console.log("submit-auth.test.ts: ok");
