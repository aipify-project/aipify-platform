import assert from "node:assert/strict";
import {
  AGENT2_PRODUCT_CARD_OWNERSHIP,
  resolveAgent2ProductCardState,
} from "./agent2-card-states";
import { buildUnifiedCatalog } from "./merge";
import type { UnifiedCatalogProduct } from "./types";

const catalog = buildUnifiedCatalog({ locale: "en" });
const designPack = catalog.find((p) => p.productKey === "design_pack");
assert.ok(designPack);

const fallback = resolveAgent2ProductCardState({ product: designPack });
assert.equal(fallback.registryFallback, true);
assert.equal(fallback.purchasable, false);
assert.equal(fallback.cardState, "info_only");
assert.equal(fallback.checkoutCta.kind, "info_only");
assert.equal(fallback.designPack?.orgWideUnlockForbidden, true);
assert.ok(fallback.dependsOnProductKeys.includes("kompis_web"));

const needsWeb = resolveAgent2ProductCardState({
  product: {
    ...designPack,
    app: { status: "published", visibleInStore: true, source: "core" },
    purchaseReadiness: "info_only",
  } as UnifiedCatalogProduct,
  designPackScope: {
    selectedInstallId: "inst-1",
    hasActiveKompisWeb: false,
    entitledInstallIds: [],
    activeProductKeys: [],
  },
});
assert.equal(needsWeb.cardState, "dependency_required");
assert.equal(needsWeb.purchasable, false);

const ownedSite = resolveAgent2ProductCardState({
  product: {
    ...designPack,
    app: { status: "published", visibleInStore: true, source: "core" },
    entitlementActive: false,
  } as UnifiedCatalogProduct,
  designPackScope: {
    selectedInstallId: "inst-1",
    hasActiveKompisWeb: true,
    entitledInstallIds: ["inst-1"],
    activeProductKeys: ["design_pack"],
  },
});
assert.equal(ownedSite.cardState, "owned");
assert.equal(ownedSite.designPack?.entitlement.active, true);

const wrongSite = resolveAgent2ProductCardState({
  product: {
    ...designPack,
    app: { status: "published", visibleInStore: true, source: "core" },
  } as UnifiedCatalogProduct,
  designPackScope: {
    selectedInstallId: "inst-b",
    hasActiveKompisWeb: true,
    entitledInstallIds: ["inst-a"],
    activeProductKeys: ["design_pack"],
  },
});
assert.notEqual(wrongSite.cardState, "owned");
assert.equal(wrongSite.purchasable, false);

const coreDenied = resolveAgent2ProductCardState({
  product: {
    ...designPack,
    app: { status: "unpublished", visibleInStore: false, source: "core" },
    purchaseReadiness: "info_only",
  } as UnifiedCatalogProduct,
});
assert.equal(coreDenied.corePublished, false);
assert.equal(coreDenied.purchasable, false);

const web = catalog.find((p) => p.productKey === "kompis_web");
assert.ok(web);
const webFallback = resolveAgent2ProductCardState({ product: web });
assert.equal(webFallback.purchasable, false);
assert.notEqual(webFallback.checkoutCta.kind, "buy");

assert.equal(AGENT2_PRODUCT_CARD_OWNERSHIP.owner, "agent_1");
assert.equal(AGENT2_PRODUCT_CARD_OWNERSHIP.uiOwner, "agent_2");

console.log("agent2-card-states.test.ts: ok");
