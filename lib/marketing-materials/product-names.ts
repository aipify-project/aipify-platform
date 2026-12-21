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
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";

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
  unknownLabel?: string,
): string {
  const mappedLocale = matchCustomerActiveLocale(locale);
  const key = normalizeMaterialsProductKey(productKey);
  const named = cspProductDisplayName(key, mappedLocale ?? locale);
  if (named) return named;
  const provided = unknownLabel?.trim();
  if (provided) return provided;
  if (mappedLocale) return UNKNOWN_PRODUCT_LABEL[mappedLocale] ?? UNKNOWN_PRODUCT_LABEL.en;
  return UNKNOWN_PRODUCT_LABEL.en;
}

/** Seller-register rows keep family names for extra SKUs and commercial aliases. */
export function sellerRegisterProductDisplayName(
  productKey: string,
  locale: string,
  unknownLabel?: string,
): string {
  const key = productKey.trim().toLowerCase();
  let family = key;
  if (
    key === "website" ||
    key === "websites" ||
    key === "website_kompis" ||
    key === "buddy_web" ||
    key.startsWith("kompis_web")
  ) {
    family = "kompis_web";
  } else if (
    key === "buddy_business" ||
    key === "kompis_business" ||
    key.startsWith("kompis_bedrift")
  ) {
    family = "kompis_bedrift";
  } else if (key === "sales_partner" || key.startsWith("sales_partner_")) {
    family = "sales_partner";
  }
  return marketingMaterialsProductDisplayName(family, locale, unknownLabel);
}

export function marketingMaterialsCatalogProductKeys(): readonly CspCatalogProductKey[] {
  return CSP_CATALOG_PRODUCTS.map((p) => p.key);
}
