import assert from "node:assert/strict";
import { sanitizePublicSellerSignupError } from "./public-signup-errors";

assert.equal(
  sanitizePublicSellerSignupError("operator does not exist: text ->> unknown"),
  "Something went wrong. Please try again.",
);

assert.equal(
  sanitizePublicSellerSignupError(
    'duplicate key value violates unique constraint "customers_email_lower_uidx"',
  ),
  "Something went wrong. Please try again.",
);

assert.equal(
  sanitizePublicSellerSignupError("terms_accepted is required"),
  "terms_accepted is required",
);

assert.equal(
  sanitizePublicSellerSignupError("csp_seller_exists"),
  "csp_seller_exists",
);

assert.equal(
  sanitizePublicSellerSignupError("seller_application_already_exists"),
  "An application for this account already exists. Sign in to continue in the seller panel.",
);

assert.equal(
  sanitizePublicSellerSignupError("existing_account_application_conflict"),
  "This account is already registered. Sign in with your existing account to continue as a seller.",
);

assert.equal(sanitizePublicSellerSignupError(""), "Something went wrong. Please try again.");

console.log("public-signup-errors.test.ts: ok");
