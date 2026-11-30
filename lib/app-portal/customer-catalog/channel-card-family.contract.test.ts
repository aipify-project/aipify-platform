/**
 * A03 — APP store / Growth Partners share the approved global-v1 card family identity.
 * Merchant Sales Partner product register remains a separate surface.
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { APP_STORE_BRAND_LOGO_SRC } from "@/lib/app-portal/customer-catalog/brand-assets";
import {
  resolveCatalogProductTitle,
  resolveDependencyProductLabel,
} from "@/lib/app-portal/customer-catalog/resolve-product-copy";
import { buildCustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import { createTranslator } from "@/lib/i18n/translate";

const root = process.cwd();
const cardSrc = readFileSync(join(root, "components/app/catalog/AppProductStoreCard.tsx"), "utf8");
assert.match(cardSrc, /data-product-store-card="global-v1"/);
assert.match(cardSrc, /APP_STORE_BRAND_LOGO_SRC/);
assert.match(cardSrc, /resolveDependencyProductLabel/);
assert.ok(APP_STORE_BRAND_LOGO_SRC.startsWith("/"));

const catalogPage = readFileSync(join(root, "components/app/catalog/CustomerProductCatalog.tsx"), "utf8");
assert.match(catalogPage, /AppProductStoreCard/);
assert.match(catalogPage, /min-\[1200px\]:grid-cols-4/);

// Growth Partners seller surfaces must not invent a parallel photographic card for Aipify catalog products.
const growthHits = [
  "components/app/growth-partners",
  "components/partners-portal",
  "components/shared/product-catalog",
].flatMap((dir) => {
  const path = join(root, dir);
  if (!existsSync(path)) return [] as string[];
  return [path];
});
assert.ok(growthHits.length > 0);
const sharedCard = readFileSync(
  join(root, "components/shared/product-catalog/PremiumProductCatalogCard.tsx"),
  "utf8",
);
assert.match(sharedCard, /APP_STORE_BRAND_LOGO_SRC/);

const noDict = JSON.parse(
  readFileSync(join(root, "locales/no/customer-app/customerCatalog.json"), "utf8"),
);
const labels = buildCustomerCatalogLabels(
  createTranslator({ customerApp: { customerCatalog: noDict.customerCatalog } }),
);
assert.equal(
  resolveCatalogProductTitle(
    {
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
    },
    labels,
  ),
  labels.designPackTitle,
);
assert.equal(resolveDependencyProductLabel("kompis_web", labels), labels.kompisWebTitle);
assert.doesNotMatch(resolveDependencyProductLabel("kompis_web", labels), /kompis_web/);

// Merchant SP product commission is a different surface (not Aipify catalog clone).
const spProducts = readFileSync(
  join(root, "components/app/sales-partner-commercial/SalesPartnerProductCommissionPanel.tsx"),
  "utf8",
);
assert.doesNotMatch(spProducts, /data-product-store-card="global-v1"/);
assert.match(spProducts, /var\(--app-primary\)/);

console.log("channel-card-family.contract.test.ts: ok");
