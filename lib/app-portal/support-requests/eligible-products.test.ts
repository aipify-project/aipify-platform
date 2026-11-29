import assert from "node:assert/strict";
import { buildSupportEligibleProducts } from "./eligible-products";

const labels = {
  kompisWeb: "Buddy Web",
  kompisBedrift: "Buddy Business",
  salesPartner: "Sales Partner",
};

const none = buildSupportEligibleProducts(
  {
    webKind: "no_module",
    webPlan: null,
    bedrift: "not_licensed",
    salesPartnerCommercial: "not_licensed",
  },
  labels,
);
assert.equal(none.length, 0);

const lifetimeWeb = buildSupportEligibleProducts(
  {
    webKind: "unknown_plan",
    webPlan: null,
    bedrift: "not_licensed",
    salesPartnerCommercial: "not_licensed",
  },
  labels,
);
assert.deepEqual(lifetimeWeb, [{ id: "kompis_web", label: "Buddy Web" }]);

const paidPartner = buildSupportEligibleProducts(
  {
    webKind: "known_plan",
    webPlan: "pro",
    bedrift: "licensed",
    salesPartnerCommercial: "licensed",
  },
  labels,
);
assert.equal(paidPartner.length, 3);
assert.equal(paidPartner[0]?.id, "kompis_web");
assert.match(paidPartner[0]?.label ?? "", /Buddy Web/);
assert.equal(paidPartner[1]?.id, "kompis_bedrift");
assert.equal(paidPartner[2]?.id, "sales_partner");

const unavailable = buildSupportEligibleProducts(
  {
    webKind: "unavailable",
    webPlan: null,
    bedrift: "unknown",
    salesPartnerCommercial: "unknown",
  },
  labels,
);
assert.equal(unavailable.length, 0);

console.log("eligible-products.test.ts: ok");
