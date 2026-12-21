/**
 * Production purchase allowlist for the three V7 commercial families.
 * Checkout flags, org authorization, published offers, and Stripe LIVE proof
 * remain fail-closed. This module never opens checkout by itself.
 */

import {
  STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1,
  type StripeLiveOwnerManifestRow,
} from "./stripe-live-owner-price-manifest-v1";
import type { CommerceBillingInterval } from "./types";

export type ProductionPurchaseFamily = "kompis_web" | "kompis_bedrift" | "sales_partner";

const THREE_PRODUCT_MANIFEST_PREFIXES = [
  "sales_partner_",
  "buddy_web_standard_",
  "buddy_web_pro_",
  "buddy_business_starter_",
  "buddy_business_professional_",
  "buddy_business_business_",
  "buddy_business_enterprise_",
] as const;

export function productionPurchaseFamilyForProductKey(
  productKey: string,
): ProductionPurchaseFamily | null {
  const id = productKey.trim().toLowerCase();
  if (id === "website_kompis" || id === "kompis_web" || id === "kompis-web") {
    return "kompis_web";
  }
  if (id === "kompis_bedrift" || id === "kompis-bedrift") {
    return "kompis_bedrift";
  }
  if (
    id === "sales_partner" ||
    id === "sales-partner" ||
    id === "aipify_sales_partner" ||
    id === "sales_partner_commercial"
  ) {
    return "sales_partner";
  }
  return null;
}

export function isProductionThreeProductPurchaseKey(productKey: string): boolean {
  return productionPurchaseFamilyForProductKey(productKey) !== null;
}

function isThreeProductManifestRow(row: StripeLiveOwnerManifestRow): boolean {
  if (!row.stripePriceId) return false;
  if (row.interval === "one_time") return false;
  return THREE_PRODUCT_MANIFEST_PREFIXES.some((prefix) => row.manifestKey.startsWith(prefix));
}

export function listProductionThreeProductLiveBindings(): readonly StripeLiveOwnerManifestRow[] {
  return STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1.filter(isThreeProductManifestRow);
}

export function amountMajorToMinor(amountMajor: number): number | null {
  if (!Number.isFinite(amountMajor) || amountMajor < 0) return null;
  const minor = Math.round(amountMajor * 100);
  if (Math.abs(amountMajor * 100 - minor) > 1e-6) return null;
  return minor;
}

export function resolveProductionThreeProductLiveBinding(input: {
  productKey: string;
  stripePriceId: string;
  amountMajor: number;
  currency: string;
  interval: CommerceBillingInterval;
}): StripeLiveOwnerManifestRow | null {
  if (!isProductionThreeProductPurchaseKey(input.productKey)) return null;
  if (input.interval === "one_time") return null;
  const priceId = input.stripePriceId.trim();
  if (!priceId.startsWith("price_")) return null;
  const amountMinor = amountMajorToMinor(input.amountMajor);
  if (amountMinor == null) return null;
  const currency = input.currency.trim().toUpperCase();
  return (
    listProductionThreeProductLiveBindings().find(
      (row) =>
        row.stripePriceId === priceId &&
        row.unitAmountMinor === amountMinor &&
        row.currency === currency &&
        row.interval === input.interval,
    ) ?? null
  );
}
