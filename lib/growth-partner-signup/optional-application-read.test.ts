import assert from "node:assert/strict";
import test from "node:test";
import { readSharedSellerOptionalFieldsFromMetadata } from "./optional-application-read";

test("canonical metadata maps sales background and never defaults gender", () => {
  const snapshot = readSharedSellerOptionalFieldsFromMetadata({
    sales_background: "  Sold software in the Nordics.  ",
    gender: "",
  });
  assert.equal(snapshot.salesBackground, "Sold software in the Nordics.");
  assert.equal(snapshot.gender, null);
});

test("legacy experience metadata remains readable as sales background", () => {
  const snapshot = readSharedSellerOptionalFieldsFromMetadata({
    experience: "Retail sales",
    gender: "prefer_not_to_say",
  });
  assert.equal(snapshot.salesBackground, "Retail sales");
  assert.equal(snapshot.gender, "prefer_not_to_say");
});

test("unknown gender values are discarded", () => {
  const snapshot = readSharedSellerOptionalFieldsFromMetadata({ gender: "guessed" });
  assert.equal(snapshot.gender, null);
});
