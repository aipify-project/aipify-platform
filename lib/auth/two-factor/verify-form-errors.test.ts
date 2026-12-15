import assert from "node:assert/strict";
import test from "node:test";
import { mapTwoFactorVerifyClientError } from "./verify-form-errors";

test("maps stable MFA verify error codes", () => {
  assert.equal(mapTwoFactorVerifyClientError("unauthorized"), "unauthorized");
  assert.equal(mapTwoFactorVerifyClientError("Unauthorized"), "unauthorized");
  assert.equal(mapTwoFactorVerifyClientError("configError"), "configError");
  assert.equal(mapTwoFactorVerifyClientError("notEnabled"), "notEnabled");
  assert.equal(mapTwoFactorVerifyClientError("challengeCreateFailed"), "challengeCreateFailed");
  assert.equal(mapTwoFactorVerifyClientError("challengeNotFound"), "challengeNotFound");
  assert.equal(mapTwoFactorVerifyClientError("challenge_not_found"), "challengeNotFound");
  assert.equal(mapTwoFactorVerifyClientError("bogus"), "generic");
  assert.equal(mapTwoFactorVerifyClientError(null), "generic");
});
