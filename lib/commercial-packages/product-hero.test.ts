import assert from "node:assert/strict";
import { buildWorkspaceProductCards } from "./product-hero";

const webOnly = buildWorkspaceProductCards({
  webKind: "known_plan",
  webPlan: "pro",
  bedrift: "not_licensed",
  salesPartnerCommercial: "not_licensed",
});
assert.equal(webOnly.find((c) => c.id === "kompis_web")?.status, "active");
assert.equal(webOnly.find((c) => c.id === "kompis_web")?.inMyProducts, true);
assert.equal(webOnly.find((c) => c.id === "kompis_web")?.primaryAction, "open");
assert.equal(webOnly.find((c) => c.id === "kompis_bedrift")?.status, "not_licensed");
assert.equal(webOnly.find((c) => c.id === "kompis_bedrift")?.inMyProducts, false);
assert.equal(webOnly.find((c) => c.id === "sales_partner")?.status, "available");
assert.equal(webOnly.find((c) => c.id === "sales_partner")?.inMyProducts, false);
assert.equal(webOnly.find((c) => c.id === "sales_partner")?.openHref, "/app/store/sales-partner");
assert.equal(webOnly.find((c) => c.id === "sales_partner")?.primaryAction, "view");
assert.notEqual(webOnly.find((c) => c.id === "sales_partner")?.status, "active");

const bedriftOnly = buildWorkspaceProductCards({
  webKind: "no_module",
  webPlan: null,
  bedrift: "licensed",
  salesPartnerCommercial: "not_licensed",
});
assert.equal(bedriftOnly.find((c) => c.id === "kompis_bedrift")?.status, "active");
assert.equal(bedriftOnly.find((c) => c.id === "kompis_bedrift")?.inMyProducts, true);
assert.equal(bedriftOnly.find((c) => c.id === "kompis_web")?.status, "not_licensed");
assert.equal(bedriftOnly.find((c) => c.id === "kompis_web")?.inMyProducts, false);

const unassignedWeb = buildWorkspaceProductCards({
  webKind: "unknown_plan",
  webPlan: null,
  bedrift: "unknown",
  salesPartnerCommercial: "unknown",
});
assert.equal(unassignedWeb.find((c) => c.id === "kompis_web")?.inMyProducts, true);
assert.equal(unassignedWeb.find((c) => c.id === "kompis_web")?.status, "active");
assert.equal(unassignedWeb.find((c) => c.id === "kompis_web")?.planChip, null);

const paidPartner = buildWorkspaceProductCards({
  webKind: "known_plan",
  webPlan: "pro",
  bedrift: "not_licensed",
  salesPartnerCommercial: "licensed",
});
assert.equal(paidPartner.find((c) => c.id === "sales_partner")?.status, "active");
assert.equal(paidPartner.find((c) => c.id === "sales_partner")?.inMyProducts, true);
assert.equal(paidPartner.find((c) => c.id === "sales_partner")?.primaryAction, "open");

const none = buildWorkspaceProductCards({
  webKind: "unavailable",
  webPlan: null,
  bedrift: "unknown",
  salesPartnerCommercial: "unknown",
});
assert.equal(none.every((c) => c.status !== "active"), true);

console.log("product-hero.test.ts: ok");
