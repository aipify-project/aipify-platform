import assert from "node:assert/strict";
import {
  MERCHANT_PRODUCT_VARIANTS_WRITES_ACTIVATED,
  addOptionDef,
  addOptionValue,
  emptyMerchantProductVariants,
  previewVariantCombinations,
  validateMerchantProductVariants,
} from "./merchant-product-variants";

assert.equal(MERCHANT_PRODUCT_VARIANTS_WRITES_ACTIVATED, false);

let state = emptyMerchantProductVariants();
state = addOptionDef(state, "Size");
state = addOptionValue(state, "size", "S");
state = addOptionValue(state, "size", "M");
state = addOptionDef(state, "Color");
state = addOptionValue(state, "color", "Black");
state = addOptionValue(state, "color", "White");

const preview = previewVariantCombinations(state.options, "EUR");
assert.equal(preview.length, 4);
assert.ok(preview.every((v) => v.currency === "EUR"));
assert.ok(previewVariantCombinations(state.options, "ZZZ").every((v) => v.currency === ""));
assert.ok(preview.some((v) => v.label.includes("S") && v.label.includes("Black")));

state = { ...state, variants: preview };
assert.deepEqual(validateMerchantProductVariants(state), []);

console.log("merchant-product-variants.test.ts: ok");
