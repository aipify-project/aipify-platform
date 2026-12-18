import assert from "node:assert/strict";
import {
  VERIFICATION_CODE_LENGTH,
  formatVerificationDigitLabel,
  isCompleteVerificationCode,
  normalizeVerificationCodeDigits,
  normalizeVerificationDigitsFromPaste,
  verificationCodeDigitsFromValue,
} from "./verification-code-input";

assert.equal(VERIFICATION_CODE_LENGTH, 6);
assert.equal(normalizeVerificationCodeDigits("12-34-56"), "123456");
assert.equal(normalizeVerificationCodeDigits("1234567890"), "123456");
assert.equal(isCompleteVerificationCode("123456"), true);
assert.equal(isCompleteVerificationCode("12345"), false);
assert.equal(isCompleteVerificationCode("12ab56"), false);
assert.deepEqual(verificationCodeDigitsFromValue("12"), ["1", "2", "", "", "", ""]);
assert.deepEqual(normalizeVerificationDigitsFromPaste("98 76 54"), [
  "9",
  "8",
  "7",
  "6",
  "5",
  "4",
]);
assert.equal(
  formatVerificationDigitLabel("Digit {n} of {total}", 3),
  "Digit 3 of 6",
);

console.log("verification-code-input.test.ts: all assertions passed");
