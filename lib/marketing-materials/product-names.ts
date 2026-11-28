/**
 * Display names for materials product filters.
 * Prefer Core catalog locale titles (Kompis in NO/SV/DA, Buddy elsewhere).
 */

import {
  CSP_CATALOG_PRODUCTS,
  type CspCatalogProductKey,
} from "@/lib/certified-sales-partner/product-catalog-display";
import { pickLocale } from "@/lib/certified-sales-partner/academy/types";

export function marketingMaterialsProductDisplayName(
  productKey: string,
  locale: string,
): string {
  const key = productKey.trim().toLowerCase();
  const catalog = CSP_CATALOG_PRODUCTS.find((p) => p.key === key);
  if (catalog) return pickLocale(catalog.title, locale);
  return productKey;
}

export function marketingMaterialsCatalogProductKeys(): readonly CspCatalogProductKey[] {
  return CSP_CATALOG_PRODUCTS.map((p) => p.key);
}
