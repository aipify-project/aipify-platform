/**
 * Product-store card icon registry — reusable for current and future products.
 * Prefer titleKey, then product id family; generic package fallback otherwise.
 */

import type { CatalogProduct } from "./model";

export type AppStoreProductIconKind =
  | "monitor"
  | "building"
  | "chart"
  | "palette"
  | "package";

export function resolveAppStoreProductIconKind(
  product: Pick<CatalogProduct, "id" | "titleKey">,
): AppStoreProductIconKind {
  if (product.titleKey === "kompisWeb") return "monitor";
  if (product.titleKey === "kompisBedrift") return "building";
  if (product.titleKey === "salesPartner") return "chart";
  if (product.titleKey === "designPack") return "palette";

  const id = product.id.toLowerCase();
  if (id.includes("website") || id.includes("kompis_web") || id.includes("kompis-web")) {
    return "monitor";
  }
  if (id.includes("bedrift") || id.includes("business")) return "building";
  if (id.includes("sales") || id.includes("seller")) return "chart";
  if (id.includes("design")) return "palette";
  return "package";
}
