/**
 * Native language display helpers.
 * Uppercase only when the script has meaningful case mapping.
 */

const CASELESS_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0590-\u05FF]/;

export function supportsNativeUppercase(nativeName: string): boolean {
  const trimmed = nativeName.trim();
  if (!trimmed) return false;
  if (CASELESS_SCRIPT.test(trimmed)) return false;
  return trimmed.toLocaleUpperCase("en-US") !== trimmed.toLocaleLowerCase("en-US");
}

export function toNativeUppercaseName(nativeName: string, localeHint = "en-US"): string {
  const trimmed = nativeName.trim();
  if (!supportsNativeUppercase(trimmed)) return trimmed;
  try {
    return trimmed.toLocaleUpperCase(localeHint);
  } catch {
    return trimmed.toLocaleUpperCase("en-US");
  }
}
