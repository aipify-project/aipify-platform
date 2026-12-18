import assert from "node:assert/strict";
import { sanitizePublicSellerSignupError } from "./public-signup-errors";

assert.equal(
  sanitizePublicSellerSignupError("operator does not exist: text ->> unknown"),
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

assert.equal(sanitizePublicSellerSignupError(""), "Something went wrong. Please try again.");

console.log("public-signup-errors.test.ts: ok");
