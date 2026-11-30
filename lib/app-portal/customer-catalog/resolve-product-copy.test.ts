import assert from "node:assert/strict";
import { buildCustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import {
  resolveCatalogProductTitle,
  resolveDependencyProductLabel,
} from "@/lib/app-portal/customer-catalog/resolve-product-copy";
import type { CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import { createTranslator } from "@/lib/i18n/translate";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const noDict = JSON.parse(
  readFileSync(join(process.cwd(), "locales/no/customer-app/customerCatalog.json"), "utf8"),
);
const labels = buildCustomerCatalogLabels(
  createTranslator({ customerApp: { customerCatalog: noDict.customerCatalog } }),
);

const designPack: CatalogProduct = {
  id: "design_pack",
  categoryId: "addons",
  titleKey: "designPack",
  title: "Design Pack",
  descriptionKey: "designPack",
  description: null,
  imagePath: null,
  state: "not_licensed",
  lifetime: false,
  prices: [],
  features: [],
  dependsOnProductKeys: ["kompis_web"],
  openHref: null,
  checkoutEnabled: false,
};

assert.equal(resolveCatalogProductTitle(designPack, labels), labels.designPackTitle);
assert.equal(
  resolveCatalogProductTitle(
    { ...designPack, titleKey: "salesPartner", title: "Sales Partner Starter" },
    labels,
  ),
  labels.salesPartnerTitle,
);
assert.equal(
  resolveCatalogProductTitle(
    { ...designPack, titleKey: "kompisWeb", title: "Buddy Web" },
    labels,
  ),
  labels.kompisWebTitle,
);
assert.equal(
  resolveCatalogProductTitle(
    { ...designPack, titleKey: "kompisWeb", title: "Custom Workspace Name" },
    labels,
  ),
  "Custom Workspace Name",
);

assert.equal(resolveDependencyProductLabel("kompis_web", labels), labels.kompisWebTitle);
assert.equal(resolveDependencyProductLabel("website_kompis", labels), labels.kompisWebTitle);
assert.doesNotMatch(resolveDependencyProductLabel("kompis_web", labels), /kompis_web/);

const cardSrc = readFileSync(
  join(process.cwd(), "components/app/catalog/AppProductStoreCard.tsx"),
  "utf8",
);
assert.match(cardSrc, /resolveDependencyProductLabel/);
assert.doesNotMatch(cardSrc, /dependsOnProductKeys\.join/);
assert.match(cardSrc, /purchaseClosed/);
assert.doesNotMatch(
  cardSrc,
  /product\.state === "active" \? labels\.manageProduct : labels\.manageProduct/,
);

console.log("resolve-product-copy.test.ts: ok");
