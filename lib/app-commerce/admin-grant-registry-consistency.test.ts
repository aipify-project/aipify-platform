/**
 * Verifies Store, Seller, admin grants, and module activation share Canonical Product Registry.
 */
import assert from "node:assert/strict";
import { CANONICAL_PRODUCT_REGISTRY } from "@/lib/product-catalog/registry";
import {
  buildUnifiedCatalog,
  filterAppStoreProducts,
  filterSalesCatalogProducts,
} from "@/lib/product-catalog/merge";
import { buildAdminGrantCatalog } from "@/lib/app-commerce/admin-grant-from-registry";
import { ADMIN_PRODUCT_ARCHITECTURE_MATRIX } from "@/lib/app-commerce/admin-product-architecture-matrix";
import { CUSTOMER_ACTIVE_LOCALE_ORDER } from "@/lib/i18n/customer-active-locale-registry";

const registryKeys = new Set(CANONICAL_PRODUCT_REGISTRY.map((p) => p.productKey));

{
  const catalog = buildUnifiedCatalog({ locale: "en", coreProducts: [] });
  assert.equal(catalog.length, CANONICAL_PRODUCT_REGISTRY.length);
  for (const p of catalog) {
    assert.ok(registryKeys.has(p.productKey), `unified missing registry key ${p.productKey}`);
  }
}

{
  const admin = buildAdminGrantCatalog({ locale: "en" });
  assert.equal(admin.source, "canonical_product_registry");
  for (const key of registryKeys) {
    assert.ok(
      admin.products.some((p) => p.productKey === key),
      `admin grant catalog missing registry product ${key}`,
    );
  }
  assert.equal(ADMIN_PRODUCT_ARCHITECTURE_MATRIX.length, CANONICAL_PRODUCT_REGISTRY.length);
}

{
  // APP / SALE filters are channel views of the same registry — not separate catalogs.
  const unified = buildUnifiedCatalog({
    locale: "en",
    coreProducts: [
      {
        id: "1",
        productKey: "kompis_web",
        title: "Buddy Web",
        currency: "NOK",
        fixedCommissionAmount: null,
        published: true,
        publishApp: true,
        publishSale: true,
      },
    ],
    coreChannelApplied: true,
  });
  const app = filterAppStoreProducts(unified);
  const sale = filterSalesCatalogProducts(unified);
  assert.ok(app.every((p) => registryKeys.has(p.productKey)));
  assert.ok(sale.every((p) => registryKeys.has(p.productKey)));
}

{
  // GLC / customer active locales — no module-local language array in admin grant path.
  assert.ok(CUSTOMER_ACTIVE_LOCALE_ORDER.includes("en"));
  assert.ok(CUSTOMER_ACTIVE_LOCALE_ORDER.includes("es"));
  assert.equal(CUSTOMER_ACTIVE_LOCALE_ORDER.length, 7);
}

console.log("admin-grant-registry-consistency.test.ts: OK");
