/** Shared 6-digit verification code helpers (passwordless OTP + TOTP). */

export const VERIFICATION_CODE_LENGTH = 6;

export function normalizeVerificationCodeDigits(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, VERIFICATION_CODE_LENGTH);
}

export function verificationCodeDigitsFromValue(value: string): string[] {
  const digits = normalizeVerificationCodeDigits(value).split("");
  while (digits.length < VERIFICATION_CODE_LENGTH) digits.push("");
  return digits.slice(0, VERIFICATION_CODE_LENGTH);
}

export function isCompleteVerificationCode(value: string): boolean {
  return new RegExp(`^\\d{${VERIFICATION_CODE_LENGTH}}$`).test(
    normalizeVerificationCodeDigits(value),
  );
}

export function normalizeVerificationDigitsFromPaste(raw: string): string[] {
  return verificationCodeDigitsFromValue(raw);
}

export function formatVerificationDigitLabel(
  template: string,
  indexOneBased: number,
  total: number = VERIFICATION_CODE_LENGTH,
): string {
  return template
    .replace(/\{n\}/g, String(indexOneBased))
    .replace(/\{total\}/g, String(total));
}
