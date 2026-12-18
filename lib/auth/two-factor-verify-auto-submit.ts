/** Pure helpers for 2FA verify auto-submit (login challenge form). */

import {
  isCompleteVerificationCode,
  normalizeVerificationDigitsFromPaste,
} from "@/lib/auth/verification-code-input";

export function isCompleteTotpCode(digits: readonly string[]): boolean {
  return isCompleteVerificationCode(digits.join(""));
}

export function shouldAutoSubmitTotpCode(input: {
  digits: readonly string[];
  autoAttemptedCode: string | null;
  recoveryMode: boolean;
  booting: boolean;
  loading: boolean;
  submitInFlight: boolean;
}): boolean {
  if (input.recoveryMode || input.booting || input.loading || input.submitInFlight) {
    return false;
  }
  if (!isCompleteTotpCode(input.digits)) return false;
  const code = input.digits.join("");
  // Same completed code must not auto-fire again after a failed verify.
  return input.autoAttemptedCode !== code;
}

export function normalizeTotpDigitsFromPaste(raw: string): string[] {
  return normalizeVerificationDigitsFromPaste(raw);
}
