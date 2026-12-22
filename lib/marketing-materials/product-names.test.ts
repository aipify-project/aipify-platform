import assert from "node:assert/strict";
import {
  marketingMaterialsProductDisplayName,
  sellerRegisterProductDisplayName,
} from "./product-names";

assert.equal(marketingMaterialsProductDisplayName("unknown_sku", "nb-NO"), "Produkt");
assert.equal(marketingMaterialsProductDisplayName("unknown_sku", "no"), "Produkt");
assert.equal(marketingMaterialsProductDisplayName("unknown_sku", "en-US"), "Product");
assert.equal(marketingMaterialsProductDisplayName("unknown_sku", "nb-NO", "Produkt"), "Produkt");
assert.equal(marketingMaterialsProductDisplayName("kompis_web", "nb-NO"), "Kompis Web");
assert.notEqual(marketingMaterialsProductDisplayName("unknown_sku", "nb-NO"), "unknown_sku");
assert.notEqual(marketingMaterialsProductDisplayName("unknown_sku", "nb-NO"), "Product");
assert.equal(sellerRegisterProductDisplayName("kompis_web_extra_domain", "nb-NO"), "Kompis Web");
assert.equal(sellerRegisterProductDisplayName("kompis_bedrift_extra_employee", "no"), "Kompis Bedrift");
assert.equal(sellerRegisterProductDisplayName("sales_partner_commercial", "en"), "Sales Partner");
assert.equal(sellerRegisterProductDisplayName("website_kompis", "sv"), "Kompis Web");
assert.equal(sellerRegisterProductDisplayName("aipify_voice", "no"), "Aipify Voice");
assert.equal(sellerRegisterProductDisplayName("aipify_booking", "no", "Produkt"), "Produkt");
assert.notEqual(sellerRegisterProductDisplayName("aipify_booking", "no"), "aipify_booking");

console.log("product-names.test.ts: ok");
