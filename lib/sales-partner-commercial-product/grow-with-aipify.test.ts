/**
 * Grow with Aipify — targeted recommendation contract.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildGrowWithAipifyModel } from "./grow-with-aipify";
import type { KompisProductAccessRead } from "@/lib/commercial-packages/portfolio-presentation";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

const baseAccess = (over: Partial<KompisProductAccessRead> = {}): KompisProductAccessRead => ({
  webKind: "unavailable",
  webPlan: null,
  bedrift: "unknown",
  salesPartnerCommercial: "licensed",
  ...over,
});

{
  const model = buildGrowWithAipifyModel({
    audience: "owner_admin",
    access: baseAccess({ webKind: "no_module", bedrift: "not_licensed" }),
    capacityUsed: 9,
    capacityMax: 10,
  });
  assert.equal(model.titleKey, "titleOwner");
  assert.ok(model.recommendations.some((r) => r.id === "capacity_upgrade"));
  assert.ok(model.recommendations.some((r) => r.id === "kompis_web"));
  assert.ok(model.recommendations.some((r) => r.id === "kompis_bedrift"));
  assert.ok(model.recommendations.every((r) => r.comingSoon === false || r.action === "none"));
  const capacity = model.recommendations.find((r) => r.id === "capacity_upgrade");
  assert.equal(capacity?.action, "upgrade");
  assert.ok(capacity?.href?.includes("sales_partner") || capacity?.href?.includes("/app/"));
}

{
  const model = buildGrowWithAipifyModel({
    audience: "owner_admin",
    access: baseAccess({ webKind: "known_plan", webPlan: "free", bedrift: "licensed" }),
    capacityUsed: 2,
    capacityMax: 10,
  });
  assert.ok(!model.recommendations.some((r) => r.id === "capacity_upgrade"));
  const webOwned = model.recommendations.find((r) => r.id === "kompis_web_open");
  assert.ok(webOwned);
  assert.equal(webOwned?.action, "open");
  assert.ok(model.recommendations.some((r) => r.id === "kompis_bedrift_open" && r.action === "open"));
  assert.ok(!model.recommendations.some((r) => r.action === "upgrade" && r.id === "kompis_web"));
}

{
  const model = buildGrowWithAipifyModel({
    audience: "seller",
    access: null,
  });
  assert.equal(model.titleKey, "titleSeller");
  assert.ok(model.recommendations.every((r) => r.kind === "sales_opportunity" || r.kind === "training"));
  assert.ok(!model.recommendations.some((r) => r.action === "upgrade"));
}

{
  const locked = buildGrowWithAipifyModel({
    audience: "seller",
    access: null,
    salesRightsOpen: false,
  });
  assert.ok(!locked.recommendations.some((r) => r.id === "seller_products"));
  assert.ok(locked.recommendations.some((r) => r.id === "seller_academy"));
}

{
  // Never invent buy CTA for unavailable Design Pack / Booking.
  const model = buildGrowWithAipifyModel({
    audience: "owner_admin",
    access: baseAccess({ webKind: "known_plan", webPlan: "pro", bedrift: "licensed" }),
    capacityUsed: 1,
    capacityMax: 25,
    designPackAvailable: false,
    bookingConnectAvailable: false,
  });
  assert.ok(!model.recommendations.some((r) => r.id === "booking_connect" && r.action !== "none"));
  assert.ok(
    !model.recommendations.some(
      (r) => r.productKey === "design_pack" && r.action !== "none" && !r.comingSoon,
    ),
  );
}

{
  const en = JSON.parse(read("locales/en/customer-app/growthPartners.json"));
  assert.equal(en.salesPartnerCommercial.grow.slogan, "Aipify works for you.");
  assert.match(en.salesPartnerCommercial.grow.items.kompisWebBenefit, /150/);
  for (const loc of ["no", "sv", "da", "pl", "uk", "es"]) {
    const d = JSON.parse(read(`locales/${loc}/customer-app/growthPartners.json`));
    assert.equal(typeof d.salesPartnerCommercial.grow.titleOwner, "string");
    assert.equal(typeof d.salesPartnerCommercial.grow.items.sellerAcademyTitle, "string");
  }
}

{
  const page = read("app/app/sales-partner/page.tsx");
  assert.match(page, /buildGrowWithAipifyModel/);
  assert.match(page, /loadSubscriptionProductReads/);
  const dash = read("components/app/sales-partner-commercial/SalesPartnerCommercialDashboard.tsx");
  assert.match(dash, /SalesPartnerGrowWithAipifyPanel/);
}

console.log("grow-with-aipify.test.ts: ok");
