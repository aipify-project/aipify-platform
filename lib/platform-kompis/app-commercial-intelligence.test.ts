/**
 * APP Kompis commercial / seller detectors — owner QA phrases + locale variants.
 */
import assert from "node:assert/strict";
import {
  isAppCommercialDiscoveryQuery,
  isAppSellerEligibilityQuery,
} from "./app-commercial-detectors";
import { isAppEntitlementProductsQuery } from "./app-entitlement-products";
import { isSellerAddressChangeQuery } from "./seller-workspace-guidance";
import { resolveKompisNavigationActions } from "@/lib/kompis-navigation";

assert.equal(isAppEntitlementProductsQuery("Hvilke produkter kan jeg bruke?"), true);
assert.equal(isAppEntitlementProductsQuery("Which products can I use?"), true);
assert.equal(isAppEntitlementProductsQuery("Vilka produkter kan jag använda?"), true);
assert.equal(
  isAppEntitlementProductsQuery("Hvilke produkter har denne kontoen lisens til?"),
  true,
);
assert.equal(isAppEntitlementProductsQuery("Hvilke produkter eier denne kontoen?"), true);

assert.equal(isAppCommercialDiscoveryQuery("Hvilken Moduler kan jeg bestille?"), true);
assert.equal(isAppCommercialDiscoveryQuery("Hvilke moduler kan jeg bestille?"), true);
assert.equal(isAppCommercialDiscoveryQuery("Which modules can I order?"), true);
assert.equal(isAppCommercialDiscoveryQuery("What modules can I buy?"), true);
assert.equal(isAppEntitlementProductsQuery("Hvilken Moduler kan jeg bestille?"), false);
assert.equal(isAppCommercialDiscoveryQuery("Hvilke produkter kan jeg bruke?"), false);

assert.equal(isAppSellerEligibilityQuery("Kan jeg selge Aipify produkter?"), true);
assert.equal(isAppSellerEligibilityQuery("Can I sell Aipify products?"), true);
assert.equal(isAppSellerEligibilityQuery("Kan jag sälja Aipify produkter?"), true);
assert.equal(isAppSellerEligibilityQuery("Kan jeg sælge Aipify produkter?"), true);
assert.equal(isAppSellerEligibilityQuery("What does Aipify cost?"), false);

assert.equal(isSellerAddressChangeQuery("Kan jeg endre adressen min?"), true);
assert.equal(isSellerAddressChangeQuery("Can I change my address?"), true);
assert.equal(isSellerAddressChangeQuery("Hvilke produkter kan jeg bruke?"), false);

const t = (key: string) => key;
const explore = resolveKompisNavigationActions({
  surface: "app",
  audiences: ["app_customer"],
  actionKeys: ["appExplore", "salesPartnerProduct", "aipifySellerApply", "subscription", "sellerProfile"],
  t,
  limit: 5,
});
assert.ok(explore.actions.some((a) => a.actionKey === "appExplore"));
assert.ok(explore.actions.some((a) => a.actionKey === "salesPartnerProduct"));
assert.ok(explore.actions.some((a) => a.actionKey === "aipifySellerApply"));
assert.ok(explore.actions.some((a) => a.actionKey === "sellerProfile"));
assert.ok(explore.actions.every((a) => a.href.startsWith("/") && !a.href.includes("://")));

console.log("app-commercial-intelligence.test.ts: ok");
