import assert from "node:assert/strict";
import test from "node:test";
import { normalizeGrowthPartnerProductKey } from "./product-certification-key";

test("product keys stay comparable across slug and catalog forms", () => {
  assert.equal(normalizeGrowthPartnerProductKey("Kompis-Web"), "kompis_web");
  assert.equal(normalizeGrowthPartnerProductKey("sales_partner"), "sales_partner");
  assert.equal(normalizeGrowthPartnerProductKey("  "), "");
});
