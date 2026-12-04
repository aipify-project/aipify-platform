/**
 * Join commerce offers to Product Center variants without inventing prices.
 * Prefer explicit variantKey; fall back to offer_id token match only.
 */

export function offerMatchesVariantKey(
  offer: { variantKey?: string; offerId?: string },
  variantKey: string,
): boolean {
  const key = variantKey.trim().toLowerCase();
  if (!key) return false;
  if (typeof offer.variantKey === "string" && offer.variantKey.trim().toLowerCase() === key) {
    return true;
  }
  const offerId = typeof offer.offerId === "string" ? offer.offerId.trim().toLowerCase() : "";
  if (!offerId) return false;
  // e.g. sales_partner_commercial_starter_month_nok
  return new RegExp(`(^|_)${escapeRegExp(key)}(_|$)`).test(offerId);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
