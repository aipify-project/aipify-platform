import assert from "node:assert/strict";
import { buildEntitledModuleEntryCards, presentModuleEntryCards } from "./module-cards";

const labels = {
  kompisWeb: "Kompis Web",
  kompisBedrift: "Kompis Bedrift",
  salesPartner: "Sales Partner",
  growthPartners: "Growth Partners",
};

const none = buildEntitledModuleEntryCards({
  access: {
    webKind: "no_module",
    webPlan: null,
    bedrift: "not_licensed",
    salesPartnerCommercial: "not_licensed",
  },
});
assert.equal(none.length, 0);

const owned = buildEntitledModuleEntryCards({
  access: {
    webKind: "unknown_plan",
    webPlan: null,
    bedrift: "licensed",
    salesPartnerCommercial: "licensed",
  },
  growthPartnersAuthorized: true,
});
assert.equal(owned.length, 3);
assert.equal(owned.some((c) => c.id === "growth_partners"), false);

const views = presentModuleEntryCards(owned, labels);
assert.equal(views.find((c) => c.id === "kompis_web")?.title, "Kompis Web");
assert.equal(views.every((c) => c.entitled), true);

const cspOnly = buildEntitledModuleEntryCards({
  access: {
    webKind: "no_module",
    webPlan: null,
    bedrift: "not_licensed",
    salesPartnerCommercial: "not_licensed",
  },
  growthPartnersAuthorized: true,
});
assert.deepEqual(cspOnly.map((c) => c.id), []);

console.log("module-cards.test.ts: ok");
