export const ESTABLISHMENT_COUNTRY_METADATA_KEY = "establishment_country";

export function parseEstablishmentCountryMetadata(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  const value = (metadata as Record<string, unknown>)[ESTABLISHMENT_COUNTRY_METADATA_KEY];
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : null;
}
