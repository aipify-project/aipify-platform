/**
 * Display names for materials product filters.
 * Family product names stay Kompis Web / Kompis Bedrift in every locale.
 * Unknown keys stay unnamed rather than showing a raw slug.
 */

import { cspProductDisplayName } from "@/lib/certified-sales-partner/product-catalog-display";
import {
  CSP_CATALOG_PRODUCTS,
  type CspCatalogProductKey,
} from "@/lib/certified-sales-partner/product-catalog-display";

const UNKNOWN_PRODUCT_LABEL: Record<string, string> = {
  en: "Product",
  no: "Produkt",
  sv: "Produkt",
  da: "Produkt",
  pl: "Produkt",
  uk: "Продукт",
  es: "Producto",
};

function normalizeMaterialsProductKey(productKey: string): string {
  const key = productKey.trim().toLowerCase();
  if (key === "website" || key === "websites" || key === "website_kompis" || key === "buddy_web") {
    return "kompis_web";
  }
  if (key === "buddy_business" || key === "kompis_business") {
    return "kompis_bedrift";
  }
  return key;
}

export function marketingMaterialsProductDisplayName(
  productKey: string,
  locale: string,
): string {
  const key = normalizeMaterialsProductKey(productKey);
  const named = cspProductDisplayName(key, locale);
  if (named) return named;
  return UNKNOWN_PRODUCT_LABEL[locale] ?? UNKNOWN_PRODUCT_LABEL.en;
}

export function marketingMaterialsCatalogProductKeys(): readonly CspCatalogProductKey[] {
  return CSP_CATALOG_PRODUCTS.map((p) => p.key);
}
