import assert from "node:assert/strict";
import { buildCustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import type { CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import {
  resolveCatalogProductBenefits,
  resolveCatalogProductDescription,
  resolveCatalogProductTitle,
  resolveDependencyProductLabel,
} from "@/lib/app-portal/customer-catalog/resolve-product-copy";

function labelsFor(map: Record<string, string>) {
  return buildCustomerCatalogLabels((key) => map[key] ?? key);
}

const baseMap: Record<string, string> = {
  "customerApp.customerCatalog.otherCategory": "Other products",
  "customerApp.customerCatalog.kompisWebTitle": "Kompis Web",
  "customerApp.customerCatalog.kompisWebDescription": "EN web desc",
  "customerApp.customerCatalog.kompisWebBenefit1": "W1",
  "customerApp.customerCatalog.kompisWebBenefit2": "W2",
  "customerApp.customerCatalog.kompisWebBenefit3": "W3",
  "customerApp.customerCatalog.kompisBedriftTitle": "Kompis Bedrift",
  "customerApp.customerCatalog.kompisBedriftDescription": "EN bedrift",
  "customerApp.customerCatalog.kompisBedriftBenefit1": "B1",
  "customerApp.customerCatalog.kompisBedriftBenefit2": "B2",
  "customerApp.customerCatalog.kompisBedriftBenefit3": "B3",
  "customerApp.customerCatalog.salesPartnerTitle": "Sales Partner",
  "customerApp.customerCatalog.salesPartnerDescription":
    "Build your own seller network for your website and store.",
  "customerApp.customerCatalog.salesPartnerBenefit1": "Own registration page",
  "customerApp.customerCatalog.salesPartnerBenefit2": "Sales links and statistics",
  "customerApp.customerCatalog.salesPartnerBenefit3": "Commission and settlement",
  "customerApp.customerCatalog.designPackTitle": "Design Pack",
  "customerApp.customerCatalog.designPackDescription": "EN design pack",
  "customerApp.customerCatalog.designPackBenefit1": "D1",
  "customerApp.customerCatalog.designPackBenefit2": "D2",
  "customerApp.customerCatalog.designPackBenefit3": "D3",
};

const enLabels = labelsFor(baseMap);
const noLabels = labelsFor({
  ...baseMap,
  "customerApp.customerCatalog.otherCategory": "Andre produkter",
  "customerApp.customerCatalog.kompisWebTitle": "Kompis Web",
  "customerApp.customerCatalog.salesPartnerDescription":
    "Bygg og driv ditt eget selgernettverk for nettstedet og butikken din.",
  "customerApp.customerCatalog.salesPartnerBenefit1": "Egen registreringsside",
  "customerApp.customerCatalog.salesPartnerBenefit2": "Salgslenker og statistikk",
  "customerApp.customerCatalog.salesPartnerBenefit3": "Provisjon og oppgjør",
  "customerApp.customerCatalog.designPackTitle": "Design Pack",
});

const salesPartner: CatalogProduct = {
  id: "sales_partner",
  categoryId: "sales_growth",
  titleKey: "salesPartner",
  title: "Sales Partner",
  descriptionKey: "salesPartner",
  description: "Build your own seller network for your website and store.",
  imagePath: null,
  state: "not_licensed",
  lifetime: false,
  prices: [],
  features: ["Own registration page", "Sales links and statistics"],
  dependsOnProductKeys: [],
  openHref: null,
  checkoutEnabled: false,
};

assert.equal(resolveCatalogProductTitle(salesPartner, noLabels), "Sales Partner");
assert.equal(
  resolveCatalogProductDescription(salesPartner, noLabels, "no"),
  "Bygg og driv ditt eget selgernettverk for nettstedet og butikken din.",
);
assert.deepEqual(resolveCatalogProductBenefits(salesPartner, noLabels, "no"), [
  "Egen registreringsside",
  "Salgslenker og statistikk",
  "Provisjon og oppgjør",
]);
assert.equal(
  resolveCatalogProductDescription(salesPartner, enLabels, "en"),
  "Build your own seller network for your website and store.",
);
assert.equal(resolveDependencyProductLabel("kompis_web", noLabels), "Kompis Web");
assert.equal(resolveDependencyProductLabel("design_pack", enLabels), "Design Pack");

const norwegianCore: CatalogProduct = {
  ...salesPartner,
  description: "Offisiell norsk Core-beskrivelse for Sales Partner.",
  features: ["Egen registreringsside", "Lokal Core-fordel"],
};
assert.equal(
  resolveCatalogProductDescription(norwegianCore, noLabels, "no"),
  "Offisiell norsk Core-beskrivelse for Sales Partner.",
);

console.log("resolve-product-copy.test.ts: ok");
