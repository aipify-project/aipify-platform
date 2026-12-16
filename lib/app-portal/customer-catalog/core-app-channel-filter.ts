/**
 * Align sealed/display customer catalog cards with Core APP channel publication.
 *
 * Rules:
 * - Core channel unavailable → fail-closed to entitled products only
 *   (never present unauthorized sealed catalog / purchase options).
 * - Core channel live + zero APP-published rows → keep sealed catalog temporarily
 *   so register migration / publish YES does not leave an empty store.
 * - Core channel live + one or more APP-published rows → Core APP list is
 *   authoritative (+ entitled opens). Sealed cards must not invent extras.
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
 * Prefer Core APP publication when present. Never empty the store solely because
 * Core answered with zero publish_app rows during register migration.
 * Does not delete sealed builders.
 */
export function resolveCustomerCatalogAgainstCoreApp(
  input: CoreAppChannelFilterInput,
): CustomerCatalog {
  const entitled = new Set<string>();
  if (input.entitledProductKeys) {
    for (const key of input.entitledProductKeys) {
      entitled.add(key.trim().toLowerCase());
    }
  }

  // Core unavailable → fail-closed (entitled opens only; no unauthorized sealed store).
  if (!input.coreChannelApplied) {
    const products = input.catalog.products.filter((product) =>
      entitled.has(catalogProductIdToCoreKey(product.id)),
    );
    return {
      ...input.catalog,
      products,
      categories: rebuildCategories(products),
    };
  }

  const corePublishedKeys = new Set<string>();
  for (const product of input.coreAppProducts) {
    if (product.app.visibleInStore && product.app.source === "core") {
      corePublishedKeys.add(product.productKey.trim().toLowerCase());
    }
  }

  // Migration bridge: Core channel live but nothing APP-published yet → keep sealed.
  if (corePublishedKeys.size === 0) {
    return input.catalog;
  }

  const allowed = new Set<string>(corePublishedKeys);
  for (const key of entitled) allowed.add(key);

  const products = input.catalog.products.filter((product) =>
    allowed.has(catalogProductIdToCoreKey(product.id)),
  );

  return {
    ...input.catalog,
    products,
    categories: rebuildCategories(products),
  };
}
