import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  decideSellerSignIn,
  decideSellerSignUp,
  isSellerAuthTransportFailure,
  isSellerExistingAccountSignUpError,
  isSellerMissingAccountSignInError,
  shouldRetrySellerAuthFailure,
} from "./seller-auth-errors";
import { resolveSellerOnboardingContinueHref } from "./submit-auth";
import { sanitizePublicSellerSignupError } from "./public-signup-errors";

const ROOT = process.cwd();
const LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;

// Clean new seller: unknown credentials must continue to signup, not "account exists".
assert.deepEqual(
  decideSellerSignIn({ message: "Invalid login credentials", status: 400, code: "invalid_credentials" }),
  { action: "signup" },
);
assert.equal(isSellerMissingAccountSignInError({ message: "Invalid login credentials", status: 400 }), true);

// Unconfirmed email stays on the confirmation path.
assert.deepEqual(
  decideSellerSignIn({ message: "Email not confirmed", status: 400, code: "email_not_confirmed" }),
  { action: "confirm_email" },
);

// Successful password grant continues the application.
assert.deepEqual(decideSellerSignIn(null), { action: "continue" });

// Privacy-preserving / confirmation-required signup has no session and is not an existing-account claim.
assert.deepEqual(decideSellerSignUp({ hasSession: false }), { action: "confirm_email" });
assert.deepEqual(decideSellerSignUp({ hasSession: true }), { action: "continue" });

// Legitimate existing account: signup reports already registered.
assert.deepEqual(
  decideSellerSignUp({
    error: { message: "User already registered", status: 422, code: "user_already_exists" },
    hasSession: false,
  }),
  { action: "existing_account" },
);
assert.equal(
  isSellerExistingAccountSignUpError({ message: "User already registered", status: 422 }),
  true,
);

// Wrong password on a real account still looks like missing credentials, then signup existing.
assert.deepEqual(
  decideSellerSignIn({ message: "Invalid login credentials", status: 400 }),
  { action: "signup" },
);

// Transport / restart / rate-limit / timeout must never be labeled as an existing account.
for (const error of [
  { message: "Failed to fetch", status: 0 },
  { message: "AuthRetryableFetchError", status: 0, name: "AuthRetryableFetchError" },
  { message: "error finding user", status: 500, code: "unexpected_failure" },
  { message: "", status: 520 },
  { message: "Web server is down", status: 521 },
  { message: "upstream", status: 503 },
  { message: "Too many requests", status: 429 },
  { message: "signin_timeout", status: 0 },
]) {
  assert.equal(isSellerAuthTransportFailure(error), true, JSON.stringify(error));
  assert.equal(shouldRetrySellerAuthFailure(error), true, JSON.stringify(error));
  assert.deepEqual(decideSellerSignIn(error), { action: "retryable_failure" });
  assert.notEqual(decideSellerSignUp({ error, hasSession: false }).action, "existing_account");
}

// Blanket HTTP 400 is not proof that the account is missing or present.
assert.deepEqual(
  decideSellerSignIn({ message: "Captcha required", status: 400 }),
  { action: "retryable_failure" },
);
assert.equal(isSellerMissingAccountSignInError({ message: "Captcha required", status: 400 }), false);

// Duplicate application / unique constraint stay generic on the public surface.
assert.equal(
  sanitizePublicSellerSignupError('duplicate key value violates unique constraint "customers_email_lower_uidx"'),
  "Something went wrong. Please try again.",
);
assert.equal(
  sanitizePublicSellerSignupError("seller_application_already_exists"),
  "An application for this account already exists. Sign in to continue in the seller panel.",
);

assert.equal(
  resolveSellerOnboardingContinueHref("/app/growth-partner", "aipify.ai", "en"),
  "https://app.aipify.ai/app/sales-partner?lang=en",
);

const formSource = readFileSync(
  join(ROOT, "components/marketing/growth-partners/GrowthPartnerApplicationForm.tsx"),
  "utf8",
);
assert.match(formSource, /decideSellerSignIn/);
assert.match(formSource, /decideSellerSignUp/);
assert.match(formSource, /shouldRetrySellerAuthFailure/);
assert.doesNotMatch(formSource, /signInError\.status === 400/);
assert.doesNotMatch(
  formSource,
  /looksMissing[\s\S]{0,400}errorExistingAccount[\s\S]{0,80}else \{\s*flagSignInRequired\(form\);\s*throw new Error\(labels\.errorExistingAccount\);/,
);
assert.match(formSource, /labels\.errorGeneric/);
assert.match(formSource, /\/api\/marketing\/growth-partner-signup/);

for (const locale of LOCALES) {
  const raw = JSON.parse(readFileSync(join(ROOT, "locales", locale, "marketing.json"), "utf8")) as {
    growthPartnersPageRedesign?: { form?: Record<string, string> };
  };
  const form = raw.growthPartnersPageRedesign?.form;
  assert.equal(typeof form?.errorExistingAccount, "string");
  assert.equal(typeof form?.errorEmailConfirmRequired, "string");
  assert.equal(typeof form?.errorGeneric, "string");
  assert.equal(typeof form?.errorSignInRequired, "string");
}

console.log("seller-auth-errors.test.ts: ok");
