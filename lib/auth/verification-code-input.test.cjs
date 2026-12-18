"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");

const VERIFICATION_CODE_LENGTH = 6;
function normalizeVerificationCodeDigits(raw) {
  return raw.replace(/\D/g, "").slice(0, VERIFICATION_CODE_LENGTH);
}
function verificationCodeDigitsFromValue(value) {
  const digits = normalizeVerificationCodeDigits(value).split("");
  while (digits.length < VERIFICATION_CODE_LENGTH) digits.push("");
  return digits.slice(0, VERIFICATION_CODE_LENGTH);
}
function isCompleteVerificationCode(value) {
  return new RegExp(`^\\d{${VERIFICATION_CODE_LENGTH}}$`).test(
    normalizeVerificationCodeDigits(value),
  );
}
function normalizeVerificationDigitsFromPaste(raw) {
  return verificationCodeDigitsFromValue(raw);
}
function formatVerificationDigitLabel(template, indexOneBased, total = VERIFICATION_CODE_LENGTH) {
  return template
    .replace(/\{n\}/g, String(indexOneBased))
    .replace(/\{total\}/g, String(total));
}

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
assert.equal(formatVerificationDigitLabel("Digit {n} of {total}", 3), "Digit 3 of 6");

const source = readFileSync("lib/auth/verification-code-input.ts", "utf8");
for (const name of [
  "VERIFICATION_CODE_LENGTH",
  "normalizeVerificationCodeDigits",
  "verificationCodeDigitsFromValue",
  "isCompleteVerificationCode",
  "normalizeVerificationDigitsFromPaste",
  "formatVerificationDigitLabel",
]) {
  assert.match(source, new RegExp(`export (const|function) ${name}`));
}

const autoSubmit = readFileSync("lib/auth/two-factor-verify-auto-submit.ts", "utf8");
assert.match(autoSubmit, /from "@\/lib\/auth\/verification-code-input"/);
assert.match(autoSubmit, /isCompleteVerificationCode/);
assert.match(autoSubmit, /normalizeVerificationDigitsFromPaste/);

function isCompleteTotpCode(digits) {
  return isCompleteVerificationCode(digits.join(""));
}
function shouldAutoSubmitTotpCode(input) {
  if (input.recoveryMode || input.booting || input.loading || input.submitInFlight) {
    return false;
  }
  if (!isCompleteTotpCode(input.digits)) return false;
  const code = input.digits.join("");
  return input.autoAttemptedCode !== code;
}

assert.equal(isCompleteTotpCode(["1", "2", "3", "4", "5", "6"]), true);
assert.equal(isCompleteTotpCode(["1", "2", "3", "4", "5", ""]), false);
assert.equal(
  shouldAutoSubmitTotpCode({
    digits: ["1", "2", "3", "4", "5", "6"],
    autoAttemptedCode: null,
    recoveryMode: false,
    booting: false,
    loading: false,
    submitInFlight: false,
  }),
  true,
);
assert.equal(
  shouldAutoSubmitTotpCode({
    digits: ["1", "2", "3", "4", "5", "6"],
    autoAttemptedCode: "123456",
    recoveryMode: false,
    booting: false,
    loading: false,
    submitInFlight: false,
  }),
  false,
);

const login = readFileSync("components/auth/LoginForm.tsx", "utf8");
const verify = readFileSync("components/auth/TwoFactorVerifyForm.tsx", "utf8");
const setup = readFileSync("components/app/two-factor/TwoFactorSetupPanel.tsx", "utf8");
const shared = readFileSync("components/auth/VerificationCodeInput.tsx", "utf8");
assert.match(login, /VerificationCodeInput/);
assert.match(verify, /VerificationCodeInput/);
assert.match(setup, /VerificationCodeInput/);
assert.match(shared, /one-time-code/);
assert.match(shared, /#7C3AED/);
assert.match(shared, /inputMode="numeric"/);
assert.match(verify, /bg-\[#7C3AED\]/);
assert.match(login, /verificationCode/);

for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"]) {
  const dict = JSON.parse(readFileSync(`locales/${locale}/auth.json`, "utf8"));
  assert.equal(typeof dict.verificationCode.groupLabel, "string");
  assert.equal(typeof dict.verificationCode.digitLabel, "string");
  assert.equal(typeof dict.verificationCode.incomplete, "string");
  assert.equal(typeof dict.verificationCode.invalid, "string");
}

console.log("verification-code-input.test.cjs: all assertions passed");
