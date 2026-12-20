import assert from "node:assert/strict";
import {
  buildAppProgramContextSnapshot,
  buildGrowthPartnersProgram,
  buildSalesPartnerCommercialProgram,
} from "./build-snapshot";
import {
  hasDualSalesPrograms,
  preferredSalesPartnerSurface,
  selectProgramTypeForPathname,
} from "./select";

const growth = buildGrowthPartnersProgram({ authorized: true, displayName: "Growth Partners" });
assert.ok(growth);
assert.equal(growth.moduleHref, "/app/sales-partner");

const commercial = buildSalesPartnerCommercialProgram({
  organizationId: "org-1",
  mayOperate: true,
  ready: true,
  programId: "prog-1",
  displayName: "Acme Sales",
});
assert.ok(commercial);
assert.equal(commercial.moduleHref, "/app/sales-partner");

const both = buildAppProgramContextSnapshot({
  organizationId: "org-1",
  programs: [growth, commercial],
});
assert.equal(both.preferredSalesPartnerSurface, "sales_partner_commercial");
assert.equal(hasDualSalesPrograms(both.programs), true);
assert.equal(
  selectProgramTypeForPathname("/app/sales-partner/customers", both.programs),
  "sales_partner_commercial",
);
assert.equal(selectProgramTypeForPathname("/partners/academy", both.programs), "growth_partners");

const cspOnly = buildAppProgramContextSnapshot({
  organizationId: null,
  programs: [growth],
});
assert.equal(cspOnly.preferredSalesPartnerSurface, "growth_partners");
assert.equal(
  selectProgramTypeForPathname("/app/sales-partner", cspOnly.programs),
  "growth_partners",
);

const noneCommercial = buildSalesPartnerCommercialProgram({
  organizationId: "org-1",
  mayOperate: false,
  ready: true,
  programId: null,
});
assert.equal(noneCommercial, null);

assert.equal(preferredSalesPartnerSurface([]), null);

console.log("program-context.test.ts: ok");
