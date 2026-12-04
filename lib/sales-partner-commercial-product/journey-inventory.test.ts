import assert from "node:assert/strict";
import {
  listJourneyForActor,
  SALES_PARTNER_COMMERCIAL_JOURNEY,
} from "./journey-inventory";

assert.ok(SALES_PARTNER_COMMERCIAL_JOURNEY.length >= 10);
assert.ok(SALES_PARTNER_COMMERCIAL_JOURNEY.some((s) => s.id === "owner_branding"));
assert.ok(SALES_PARTNER_COMMERCIAL_JOURNEY.some((s) => s.id === "owner_materials"));
assert.ok(SALES_PARTNER_COMMERCIAL_JOURNEY.some((s) => s.id === "owner_sales_registration"));
assert.ok(SALES_PARTNER_COMMERCIAL_JOURNEY.some((s) => s.id === "owner_seller_rights"));
assert.ok(
  SALES_PARTNER_COMMERCIAL_JOURNEY.every((s) => s.href.startsWith("/app/")),
);

const owner = listJourneyForActor("owner_admin");
const seller = listJourneyForActor("seller");
assert.ok(owner.some((s) => s.id === "owner_branding"));
assert.ok(!seller.some((s) => s.id === "owner_branding"));
assert.ok(seller.some((s) => s.id === "owner_materials"));

const capacity = SALES_PARTNER_COMMERCIAL_JOURNEY.find((s) => s.id === "owner_sellers");
assert.match(capacity?.notes ?? "", /never hardcode 10 globally/);

console.log("sales-partner-commercial-product/journey-inventory.test.ts: ok");
