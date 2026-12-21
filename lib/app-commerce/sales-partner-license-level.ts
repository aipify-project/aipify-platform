/**
 * Resolve Sales Partner commercial license level from verified checkout metadata.
 * Monthly and yearly published offers share the same level keys.
 */

const OFFER_LEVEL_RE =
  /^sales_partner_commercial_(starter|business|professional|enterprise)_(month|year)_nok$/i;

const LICENSE_LEVELS = ["starter", "business", "professional", "enterprise", "custom"] as const;

export type SalesPartnerLicenseLevelKey = (typeof LICENSE_LEVELS)[number];

function metaString(meta: Record<string, unknown> | null | undefined, keys: string[]): string {
  if (!meta) return "";
  for (const key of keys) {
    const value = meta[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

export function resolveSalesPartnerCommercialLicenseLevel(
  meta: Record<string, unknown> | null | undefined,
): SalesPartnerLicenseLevelKey | null {
  const offer = metaString(meta, ["commerce_offer_id", "offer_id"]);
  const offerMatch = offer.match(OFFER_LEVEL_RE);
  if (offerMatch?.[1]) {
    return offerMatch[1].toLowerCase() as SalesPartnerLicenseLevelKey;
  }
  const explicit = metaString(meta, ["license_level_key", "variant_key"]).toLowerCase();
  if ((LICENSE_LEVELS as readonly string[]).includes(explicit)) {
    return explicit as SalesPartnerLicenseLevelKey;
  }
  return null;
}
