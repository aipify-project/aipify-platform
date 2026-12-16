import assert from "node:assert/strict";
import { buildCustomerCatalog } from "./model";
import {
  catalogPricesFromSealedFamily,
  sealedFamilyDisplayState,
} from "./sealed-family-display";

const access = {
  webKind: "known_plan" as const,
  webPlan: "pro" as const,
  bedrift: "not_licensed" as const,
  salesPartnerCommercial: "licensed" as const,
  salesPartnerCapacity: {
    state: "meter" as const,
    used: 0,
    max: 10,
    licenseLevelKey: "starter",
    status: "active",
  },
};

{
  const prices = catalogPricesFromSealedFamily("kompis_bedrift");
  assert.ok(prices.some((p) => p.interval === "month" && p.amount === 799));
  assert.ok(prices.every((p) => p.offerId == null));
}

{
  assert.equal(sealedFamilyDisplayState("design_pack", "not_licensed"), "coming_later");
  assert.equal(sealedFamilyDisplayState("aipify_booking", "not_licensed"), "coming_later");
  assert.equal(sealedFamilyDisplayState("kompis_web", "active"), "active");
}

{
  const catalog = buildCustomerCatalog({
    billing: { catalog_products: [] },
    access,
    billingUnavailable: false,
    commerceCheckoutEnabled: false,
    designPackEntitledInstallIds: [],
    license: null,
  });
  const ids = catalog.products.map((p) => p.id);
  assert.ok(ids.includes("website_kompis"));
  assert.ok(ids.includes("kompis_bedrift"));
  assert.ok(ids.includes("sales_partner"));
  assert.ok(ids.includes("design_pack"));
  assert.ok(ids.includes("aipify_booking"));
  assert.ok(ids.includes("aipify_rental"));
  assert.ok(catalog.products.length >= 11);
  assert.ok(catalog.products.some((p) => p.id === "aipify_storage"));
  assert.ok(catalog.products.some((p) => p.id === "faq_space_pack"));

  const bedrift = catalog.products.find((p) => p.id === "kompis_bedrift");
  assert.ok(bedrift);
  assert.ok(bedrift!.prices.some((p) => p.amount === 799));
  assert.equal(bedrift!.checkoutEnabled, false);

  const booking = catalog.products.find((p) => p.id === "aipify_booking");
  assert.equal(booking?.state, "coming_later");
  assert.ok((booking?.prices.length ?? 0) > 0);
  assert.equal(booking?.checkoutEnabled, false);

  const design = catalog.products.find((p) => p.id === "design_pack");
  assert.equal(design?.state, "coming_later");
  assert.ok((design?.prices.length ?? 0) > 0);

  const bookingCat = catalog.categories.find((c) => c.id === "booking_rental");
  assert.ok(bookingCat);
  assert.equal(bookingCat!.labelKey, "bookingRental");
  assert.ok(bookingCat!.count >= 2);
}

console.log("sealed-family-display.test.ts: ok");
