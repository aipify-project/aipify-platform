/**
 * ISO 4217 currency validation for merchant products and commission rules.
 * Country codes are not currencies. Missing currency is not invented.
 */

const ISO_SHAPE = /^[A-Z]{3}$/;

function supportedCurrencyCodes(): Set<string> | null {
  try {
    const supportedValuesOf = (
      Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] }
    ).supportedValuesOf;
    if (typeof supportedValuesOf === "function") {
      return new Set(supportedValuesOf("currency").map((code) => code.toUpperCase()));
    }
  } catch {
    return null;
  }
  return null;
}

const SUPPORTED = supportedCurrencyCodes();

export function normalizeIso4217Currency(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toUpperCase();
  if (!ISO_SHAPE.test(code)) return null;
  if (SUPPORTED && !SUPPORTED.has(code)) return null;
  return code;
}

export function isIso4217Currency(raw: unknown): boolean {
  return normalizeIso4217Currency(raw) != null;
}
