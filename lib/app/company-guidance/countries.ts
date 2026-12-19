import { COUNTRY_OPTIONS } from "@/lib/auth/registration/constants";

/** ISO 3166-1 alpha-2 codes offered for establishment guidance. Independent of UI language. */
export const ESTABLISHMENT_COUNTRY_CODES = [
  ...COUNTRY_OPTIONS.map((item) => item.code),
  "PL",
  "UA",
  "AT",
  "BE",
  "CH",
  "IE",
  "IT",
  "PT",
  "CZ",
] as const;

export type EstablishmentCountryCode = (typeof ESTABLISHMENT_COUNTRY_CODES)[number];

const CODE_SET = new Set<string>(ESTABLISHMENT_COUNTRY_CODES);

export function isEstablishmentCountryCode(value: string | null | undefined): value is EstablishmentCountryCode {
  return Boolean(value && CODE_SET.has(value.trim().toUpperCase()));
}

export function normalizeEstablishmentCountry(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return isEstablishmentCountryCode(code) ? code : null;
}

export function establishmentCountryLabel(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
