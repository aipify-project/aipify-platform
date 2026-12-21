import assert from "node:assert/strict";
import { marketingMaterialsProductDisplayName } from "./product-names";

assert.equal(marketingMaterialsProductDisplayName("unknown_sku", "nb-NO"), "Produkt");
assert.equal(marketingMaterialsProductDisplayName("unknown_sku", "no"), "Produkt");
assert.equal(marketingMaterialsProductDisplayName("unknown_sku", "en-US"), "Product");
assert.equal(marketingMaterialsProductDisplayName("unknown_sku", "nb-NO", "Produkt"), "Produkt");
assert.equal(marketingMaterialsProductDisplayName("kompis_web", "nb-NO"), "Kompis Web");
assert.notEqual(marketingMaterialsProductDisplayName("unknown_sku", "nb-NO"), "unknown_sku");
assert.notEqual(marketingMaterialsProductDisplayName("unknown_sku", "nb-NO"), "Product");

console.log("product-names.test.ts: ok");
