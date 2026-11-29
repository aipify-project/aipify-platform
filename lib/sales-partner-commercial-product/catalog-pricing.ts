/**
 * Present Sales Partner commercial tiers from an authoritative published catalog.
 * Missing price ≠ 0. Hardcoded Stripe price IDs forbidden.
 */

import {
  SALES_PARTNER_COMMERCIAL_LEVEL_KEYS,
  SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS,
  type SalesPartnerCommercialLevelKey,
} from "./constants";

export type PublishedSalesPartnerLevelRow = {
  licenseLevelKey: string;
  label: string;
  maxActiveSellers: number | null;
  currency: string | null;
  /** Major units excluding VAT — null when unpublished. */
  priceAmountMajor: number | null;
  interval: "month" | "year" | "custom" | null;
  checkoutReady: boolean;
  contactOnly?: boolean;
};

export type SalesPartnerLevelPresentation = {
  licenseLevelKey: SalesPartnerCommercialLevelKey | string;
  label: string;
  maxActiveSellers: number | null;
  currency: string | null;
  priceAmountMajor: number | null;
  interval: "month" | "year" | "custom" | null;
  priceAvailable: boolean;
  checkoutAllowed: boolean;
  contactOnly: boolean;
  /** Product-requirement hint only — never shown as live price when catalog missing. */
  requirementHint: {
    maxActiveSellers: number | null;
    priceAmountMajorNokExVat: number | null;
  } | null;
};

function asLevelKey(value: string): SalesPartnerCommercialLevelKey | string {
  if ((SALES_PARTNER_COMMERCIAL_LEVEL_KEYS as readonly string[]).includes(value)) {
    return value as SalesPartnerCommercialLevelKey;
  }
  return value;
}

export function presentSalesPartnerCatalogLevels(
  rows: PublishedSalesPartnerLevelRow[] | null | undefined,
): SalesPartnerLevelPresentation[] {
  if (!Array.isArray(rows) || rows.length === 0) {
    return SALES_PARTNER_COMMERCIAL_LEVEL_KEYS.map((key) => {
      const req =
        key === "custom" ? null : SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS[key];
      return {
        licenseLevelKey: key,
        label: key,
        maxActiveSellers: null,
        currency: null,
        priceAmountMajor: null,
        interval: key === "custom" ? "custom" : "month",
        priceAvailable: false,
        checkoutAllowed: false,
        contactOnly: key === "custom" || true,
        requirementHint: req
          ? {
              maxActiveSellers: req.maxActiveSellers,
              priceAmountMajorNokExVat: req.priceAmountMajorNokExVat,
            }
          : { maxActiveSellers: null, priceAmountMajorNokExVat: null },
      };
    });
  }

  return rows.map((row) => {
    const key = asLevelKey(row.licenseLevelKey.trim());
    const price =
      typeof row.priceAmountMajor === "number" &&
      Number.isFinite(row.priceAmountMajor) &&
      row.priceAmountMajor > 0
        ? row.priceAmountMajor
        : null;
    const contactOnly = Boolean(row.contactOnly) || key === "custom" || !row.checkoutReady;
    return {
      licenseLevelKey: key,
      label: row.label.trim() || String(key),
      maxActiveSellers:
        typeof row.maxActiveSellers === "number" && Number.isFinite(row.maxActiveSellers)
          ? Math.max(0, Math.floor(row.maxActiveSellers))
          : null,
      currency: row.currency?.trim() || null,
      priceAmountMajor: price,
      interval: row.interval,
      priceAvailable: price != null && Boolean(row.currency?.trim()),
      checkoutAllowed: Boolean(row.checkoutReady) && price != null && !contactOnly,
      contactOnly,
      requirementHint: null,
    };
  });
}

/** Never coerce missing catalog price to zero for checkout. */
export function assertMissingPriceIsNotZero(
  presentation: SalesPartnerLevelPresentation,
): boolean {
  if (!presentation.priceAvailable) {
    return presentation.priceAmountMajor !== 0;
  }
  return presentation.priceAmountMajor != null && presentation.priceAmountMajor > 0;
}
