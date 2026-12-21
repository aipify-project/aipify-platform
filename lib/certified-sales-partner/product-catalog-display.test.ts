import assert from "node:assert/strict";
import test from "node:test";
import { LOCALES } from "@/lib/i18n/config";
import {
  CSP_CATALOG_PRODUCTS,
  cspProductDisplayName,
  cspProductDisplayNameForLocale,
  cspSalesPartnerPublicDescription,
  filterCspCatalogProducts,
  getLocalizedCspCatalogProducts,
  localizeCspCatalogProduct,
} from "./product-catalog-display";

test("catalog: three products, voice is future and not sellable", () => {
  assert.deepEqual(CSP_CATALOG_PRODUCTS.map((p) => p.key), ["kompis_web", "kompis_bedrift", "aipify_voice"]);
  const voice = CSP_CATALOG_PRODUCTS.find((p) => p.key === "aipify_voice")!;
  assert.equal(voice.future, true);
  assert.equal(voice.sellable, false);
  assert.equal(voice.plannedReferencePrice, null);
});

test("catalog: filters by category", () => {
  assert.equal(filterCspCatalogProducts("all").length, 3);
  assert.deepEqual(filterCspCatalogProducts("kompis").map((p) => p.key), ["kompis_web", "kompis_bedrift"]);
  assert.deepEqual(filterCspCatalogProducts("voice").map((p) => p.key), ["aipify_voice"]);
});

test("catalog: every product has text for every locale and no commission data", () => {
  for (const product of CSP_CATALOG_PRODUCTS) {
    for (const locale of LOCALES) {
      const localized = localizeCspCatalogProduct(product, locale);
      assert.ok(localized.title.length > 0 && localized.description.length > 0);
    }
    assert.equal("commission" in product, false);
  }
  assert.equal(getLocalizedCspCatalogProducts("no")[0].description.includes("Kompis hjelper kundene"), true);
  assert.equal(getLocalizedCspCatalogProducts("en").find((p) => p.key === "kompis_web")?.title, "Kompis Web");
  assert.equal(getLocalizedCspCatalogProducts("en").find((p) => p.key === "kompis_bedrift")?.title, "Kompis Bedrift");
  assert.equal(getLocalizedCspCatalogProducts("es").find((p) => p.key === "kompis_bedrift")?.title, "Kompis Bedrift");
  assert.equal(getLocalizedCspCatalogProducts("no").find((p) => p.key === "kompis_web")?.title, "Kompis Web");
  assert.equal(getLocalizedCspCatalogProducts("sv").find((p) => p.key === "kompis_bedrift")?.title, "Kompis Bedrift");
  assert.equal(cspProductDisplayName("kompis_bedrift", "en"), "Kompis Bedrift");
  assert.equal(cspProductDisplayName("kompis_bedrift", "no"), "Kompis Bedrift");
  assert.equal(cspProductDisplayName("sales_partner", "en"), "Sales Partner");
  assert.equal(cspProductDisplayNameForLocale("kompis_web", "nb-NO"), "Kompis Web");
  assert.equal(cspProductDisplayNameForLocale("sales_partner", "fr-FR"), null);
  assert.equal(cspProductDisplayNameForLocale("kompis_web", ""), null);
  assert.equal(cspProductDisplayNameForLocale("kompis_web", "fr-FR"), null);
  assert.match(cspSalesPartnerPublicDescription("en").text, /seller network/);
  assert.equal(cspSalesPartnerPublicDescription("nb-NO").usedFallback, false);
  assert.match(cspSalesPartnerPublicDescription("nb-NO").text, /selgernettverk/);
  assert.equal(cspSalesPartnerPublicDescription("fr-FR").usedFallback, true);
  assert.equal(cspSalesPartnerPublicDescription("fr-FR").resolvedLocale, "en");
  for (const locale of LOCALES) {
    const description = cspSalesPartnerPublicDescription(locale);
    assert.ok(description.text.length > 0, locale);
    assert.equal(description.usedFallback, false, locale);
    if (locale !== "en") {
      assert.doesNotMatch(description.text, /follow-up/i, locale);
      assert.doesNotMatch(description.text, /seller network/i, locale);
    }
  }
});

test("catalog: planned price is marked planned_not_stripe_live", () => {
  const web = CSP_CATALOG_PRODUCTS.find((p) => p.key === "kompis_web")!;
  assert.equal(web.plannedReferencePrice?.status, "planned_not_stripe_live");
});
