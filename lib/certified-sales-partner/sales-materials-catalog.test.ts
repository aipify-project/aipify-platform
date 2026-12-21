import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CSP_SALES_MATERIALS_CATALOG,
  listPublishedSalesCopy,
  listPublishedSalesCopyForLocale,
  listPublishedSalesMaterials,
} from "./sales-materials-catalog";

describe("sales-materials-catalog", () => {
  it("exposes only published items by default", () => {
    const rows = listPublishedSalesMaterials();
    assert.ok(rows.length > 0);
    assert.ok(rows.every((r) => r.published));
    assert.equal(
      rows.length,
      CSP_SALES_MATERIALS_CATALOG.filter((r) => r.published).length,
    );
  });

  it("filters by product key without inventing assets", () => {
    const web = listPublishedSalesMaterials({ productKey: "kompis_web" });
    assert.ok(web.every((r) => r.productKeys.length === 0 || r.productKeys.includes("kompis_web")));
    const unknown = listPublishedSalesMaterials({ productKey: "not_a_real_product" });
    assert.ok(unknown.every((r) => r.productKeys.length === 0));
  });

  it("maps language variants to approved marketing copy without inventing translations", () => {
    const regional = listPublishedSalesCopyForLocale({ productKey: "kompis_web", locale: "nb-NO" });
    assert.ok(regional.length > 0);
    assert.equal(regional.every((row) => row.usedFallback === false && row.sourceLocale === "no"), true);
    const englishVariant = listPublishedSalesCopyForLocale({
      productKey: "kompis_web",
      locale: "en-US",
    });
    assert.ok(englishVariant.length > 0);
    assert.equal(englishVariant.every((row) => row.sourceLocale === "en"), true);
    assert.equal(listPublishedSalesCopyForLocale({ productKey: "kompis_web", locale: "zz" }).length, 0);

    const fallback = listPublishedSalesCopy({ productKey: "kompis_web", locale: "fr-FR" });
    assert.ok(fallback.length > 0);
    assert.equal(fallback.every((row) => row.usedFallback === true && row.sourceLocale === "en"), true);
    const norwegian = listPublishedSalesCopy({ productKey: "kompis_web", locale: "nb-NO" });
    assert.equal(norwegian.every((row) => row.usedFallback === false && row.sourceLocale === "no"), true);
    const omitted = listPublishedSalesCopy({ productKey: "kompis_web" });
    assert.ok(omitted.length > 0);
    assert.equal(omitted.every((row) => row.sourceLocale === "en"), true);
  });
});
