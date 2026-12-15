/**
 * Passwordless auth contract tests — no live provider / no email delivery proof.
 */

import assert from "node:assert/strict";
import test from "node:test";
import {
  assertPasswordlessRequestAllowed,
  assertPasswordlessVerifyAllowed,
  classifyPasswordlessRequestFailure,
  classifyPasswordlessVerifyFailure,
  isPlausibleSignInEmail,
  isTrustedPasswordlessMutation,
  maskEmailForDisplay,
  normalizePasswordlessOtpCode,
  parsePasswordlessRequestPayload,
  parsePasswordlessVerifyPayload,
  recordPasswordlessRequest,
  recordPasswordlessVerifyAttempt,
  resetPasswordlessRateLimitForTests,
  PASSWORDLESS_OTP_LENGTH,
} from "./index";

test("normalize OTP preserves leading zeros as string", () => {
  assert.equal(normalizePasswordlessOtpCode("012345"), "012345");
  assert.equal(normalizePasswordlessOtpCode("12-34-56"), "123456");
  assert.equal(normalizePasswordlessOtpCode("12345"), null);
  assert.equal(normalizePasswordlessOtpCode("abcdef"), null);
  assert.equal(PASSWORDLESS_OTP_LENGTH, 6);
});

test("email normalize and mask do not leak full local part", () => {
  assert.equal(isPlausibleSignInEmail(" Owner@Example.COM "), true);
  assert.equal(maskEmailForDisplay("owner@example.com"), "o***r@example.com");
  assert.equal(parsePasswordlessRequestPayload({ email: "bad" }), null);
});

test("verify payload requires email + 6 digit token", () => {
  const ok = parsePasswordlessVerifyPayload({
    email: "user@example.com",
    token: "000111",
    next: "/app",
  });
  assert.ok(ok);
  assert.equal(ok?.token, "000111");
  assert.equal(
    parsePasswordlessVerifyPayload({ email: "user@example.com", token: "12" }),
    null,
  );
});

test("anti-enumeration soft classifies unknown user on request", () => {
  assert.equal(
    classifyPasswordlessRequestFailure("Signups not allowed for otp"),
    "unknown_account_soft",
  );
  assert.equal(classifyPasswordlessVerifyFailure("Token has expired"), "expired_code");
  assert.equal(classifyPasswordlessVerifyFailure("Invalid OTP"), "invalid_code");
  assert.equal(
    classifyPasswordlessVerifyFailure("Token has expired or is invalid"),
    "invalid_code",
  );
});

test("origin guard requires matching host", () => {
  const ok = isTrustedPasswordlessMutation(
    new Request("https://app.aipify.ai/api/auth/passwordless/request", {
      method: "POST",
      headers: { origin: "https://app.aipify.ai" },
    }),
  );
  assert.equal(ok, true);

  const bad = isTrustedPasswordlessMutation(
    new Request("https://app.aipify.ai/api/auth/passwordless/request", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    }),
  );
  assert.equal(bad, false);
});

test("rate limit cooldown after request", () => {
  resetPasswordlessRateLimitForTests();
  const email = "rate@example.com";
  const first = assertPasswordlessRequestAllowed({ email, ip: "1.2.3.4" });
  assert.equal(first.ok, true);
  recordPasswordlessRequest({ email, ip: "1.2.3.4" });
  const second = assertPasswordlessRequestAllowed({ email, ip: "1.2.3.4" });
  assert.equal(second.ok, false);
  if (!second.ok) {
    assert.equal(second.reason, "cooldown");
    assert.ok(second.retryAfterSeconds >= 1);
  }
});

test("provider rate-limit messages classify distinctly from unknown soft", () => {
  assert.equal(
    classifyPasswordlessRequestFailure("email rate limit exceeded"),
    "rate_limited",
  );
  assert.equal(
    classifyPasswordlessRequestFailure("over_email_send_rate_limit"),
    "rate_limited",
  );
});

test("verify attempt window fails closed after max", () => {
  resetPasswordlessRateLimitForTests();
  const email = "verify@example.com";
  for (let i = 0; i < 5; i++) {
    assert.equal(assertPasswordlessVerifyAllowed({ email }).ok, true);
    recordPasswordlessVerifyAttempt({ email });
  }
  const blocked = assertPasswordlessVerifyAllowed({ email });
  assert.equal(blocked.ok, false);
});

console.log("passwordless.contract.test: ok");
