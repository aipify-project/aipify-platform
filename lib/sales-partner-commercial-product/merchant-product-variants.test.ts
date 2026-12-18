import assert from "node:assert/strict";
import {
  MERCHANT_PRODUCT_VARIANTS_WRITES_ACTIVATED,
  addOptionDef,
  addOptionValue,
  emptyMerchantProductVariants,
  parseMerchantProductVariants,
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

const parsedCore = parseMerchantProductVariants({
  options: [
    {
      label: "Billing",
      optionKey: "billing",
      values: [
        { label: "Monthly", valueKey: "monthly" },
        { label: "Annual", valueKey: "annual" },
      ],
    },
  ],
  variants: [
    {
      variantKey: "monthly",
      optionValues: { billing: "monthly" },
      commissionMode: "fixed",
      fixedAmountMajor: 100,
      currency: "NOK",
    },
    {
      variantKey: "annual",
      optionValues: { billing: "annual" },
      commissionMode: "percent",
      percentRate: 10,
      currency: "NOK",
    },
  ],
});
assert.equal(parsedCore.variants[0]?.label, "Monthly");
assert.equal(parsedCore.variants[1]?.label, "Annual");
assert.equal(parsedCore.variants[0]?.selection.billing, "monthly");
assert.equal(parsedCore.variants[1]?.percentRate, 10);

console.log("merchant-product-variants.test.ts: ok");
