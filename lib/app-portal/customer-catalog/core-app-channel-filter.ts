/**
 * Align sealed/display customer catalog cards with Core APP channel publication.
 * When csp_list_app_store_products answered successfully, sealed manifests must not
 * act as a parallel product store — only Core-published APP rows (+ entitled opens).
 * When Core channel is unavailable, sealed fallback is preserved (temporary, fail-soft).
 */

import type { UnifiedCatalogProduct } from "@/lib/product-catalog/types";
import type { CatalogProduct } from "./catalog-types";
import type { CatalogCategory, CustomerCatalog } from "./model";
import { storeCategoryLabelKey } from "./categories";

/** Catalog card id → Core product_key (identity only; never invents products). */
const CATALOG_ID_TO_CORE_KEY: Readonly<Record<string, string>> = {
  website_kompis: "kompis_web",
  sales_partner: "sales_partner_commercial",
};

export function catalogProductIdToCoreKey(productId: string): string {
  const id = productId.trim().toLowerCase();
  return CATALOG_ID_TO_CORE_KEY[id] ?? id;
}

export type CoreAppChannelFilterInput = {
  catalog: CustomerCatalog;
  /** True when csp_list_app_store_products answered successfully. */
  coreChannelApplied: boolean;
  /** Already filtered to APP-visible Core products (publish_app + master_active). */
  coreAppProducts: readonly UnifiedCatalogProduct[];
  /** Entitled product keys the customer may still open when not APP-published. */
  entitledProductKeys?: ReadonlySet<string>;
};

function rebuildCategories(products: CatalogProduct[]): CatalogCategory[] {
  const categoryIds = new Set<string>(["all", "mine"]);
  for (const product of products) categoryIds.add(product.categoryId);
  return [...categoryIds].map((id) => ({
    id,
    labelKey: storeCategoryLabelKey(id),
    label: null,
    count:
      id === "all"
        ? products.length
        : id === "mine"
          ? products.filter((p) => p.state === "active").length
          : products.filter((p) => p.categoryId === id).length,
  })).filter((category) => category.id === "mine" || category.count > 0);
}

/**
 * When Core APP channel is live: drop sealed-only cards not in Core APP publication
 * (unless the org already owns the product). Does not delete sealed builders.
 */
export function resolveCustomerCatalogAgainstCoreApp(
  input: CoreAppChannelFilterInput,
): CustomerCatalog {
  if (!input.coreChannelApplied) {
    return input.catalog;
  }

  const allowed = new Set<string>();
  for (const product of input.coreAppProducts) {
    if (product.app.visibleInStore && product.app.source === "core") {
      allowed.add(product.productKey.trim().toLowerCase());
    }
  }
  if (input.entitledProductKeys) {
    for (const key of input.entitledProductKeys) {
      allowed.add(key.trim().toLowerCase());
    }
  }

  const products = input.catalog.products.filter((product) =>
    allowed.has(catalogProductIdToCoreKey(product.id)),
  );

  return {
    ...input.catalog,
    products,
    categories: rebuildCategories(products),
  };
}
