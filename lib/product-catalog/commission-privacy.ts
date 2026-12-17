/**
 * Aipify commission is an internal seller benefit.
 * Visible to: Platform admins · authorized Aipify sellers.
 * Never exposed to ordinary APP customers.
 * Feature owner: CUSTOMER APP (strip) + PLATFORM / PARTNERS (authorized reads).
 */

import { stripVariantCommission } from "./authoritative-pricing";
import type { ProductCatalogCommissionModel, UnifiedCatalogProduct } from "./types";
import type { ProductVariantDefinition } from "./variants";

export const COMMISSION_PRIVACY_AUDIENCE = {
  platformAdmin: "allowed",
  authorizedSeller: "allowed",
  appCustomer: "forbidden",
} as const;

const UNKNOWN_COMMISSION: ProductCatalogCommissionModel = { kind: "unknown" };

/** True when any variant price still carries a configured commission object. */
export function variantPricesContainCommission(variants: ProductVariantDefinition[]): boolean {
  for (const variant of variants) {
    for (const price of [variant.monthlyPrice, variant.yearlyPrice, variant.oneTimePrice]) {
      if (price?.commission != null) return true;
    }
  }
  return false;
}

/** True when product-level commission is a configured fixed/percent value. */
export function productCommissionIsConfigured(commission: ProductCatalogCommissionModel): boolean {
  if (commission.kind === "fixed") return true;
  if (commission.kind === "percent") return true;
  return false;
}

/**
 * Force APP-customer-safe projection: unknown product commission + stripped variant prices.
 * Idempotent. Use before any APP customer API/page serializes catalog rows.
 */
export function stripCommissionForAppCustomer(
  product: UnifiedCatalogProduct,
): UnifiedCatalogProduct {
  return {
    ...product,
    commission: UNKNOWN_COMMISSION,
    variants: stripVariantCommission(product.variants),
  };
}

export function stripCommissionForAppCustomerList(
  products: UnifiedCatalogProduct[],
): UnifiedCatalogProduct[] {
  return products.map(stripCommissionForAppCustomer);
}

/** Fail-closed assertion for tests / server guards. */
export function assertAppCustomerPayloadHasNoCommission(
  products: ReadonlyArray<UnifiedCatalogProduct | Record<string, unknown>>,
): { ok: true } | { ok: false; error: string; productKey?: string } {
  for (const row of products) {
    const productKey =
      typeof (row as { productKey?: unknown }).productKey === "string"
        ? (row as { productKey: string }).productKey
        : undefined;
    if ("commission" in row) {
      const commission = (row as { commission?: ProductCatalogCommissionModel }).commission;
      if (commission && productCommissionIsConfigured(commission)) {
        return { ok: false, error: "commission_leaked_to_app_customer", productKey };
      }
    }
    const variants = (row as { variants?: ProductVariantDefinition[] }).variants;
    if (Array.isArray(variants) && variantPricesContainCommission(variants)) {
      return { ok: false, error: "variant_commission_leaked_to_app_customer", productKey };
    }
  }
  return { ok: true };
}
