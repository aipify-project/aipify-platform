import assert from "node:assert/strict";
import test from "node:test";
import {
  parseSharedSellerOptionalFields,
  SELLER_SALES_BACKGROUND_MAX,
  sanitizeSellerGender,
} from "./shared-application-fields";

test("optional seller fields accept blank gender and unicode background", () => {
  const parsed = parseSharedSellerOptionalFields({
    sales_background: "  Har solgt programvare i Norden.  ",
    gender: "",
  });
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.fields.sales_background, "Har solgt programvare i Norden.");
    assert.equal(parsed.fields.gender, null);
  }
});

test("gender is never defaulted and rejects unknown values", () => {
  assert.equal(sanitizeSellerGender(undefined), null);
  assert.equal(sanitizeSellerGender("female"), "female");
  const rejected = parseSharedSellerOptionalFields({ gender: "guessed" });
  assert.equal(rejected.ok, false);
});

test("sales background longer than the shared max is rejected", () => {
  const parsed = parseSharedSellerOptionalFields({
    experience: "x".repeat(SELLER_SALES_BACKGROUND_MAX + 1),
  });
  assert.equal(parsed.ok, false);
  if (!parsed.ok) assert.equal(parsed.error, "sales_background_too_long");
});
