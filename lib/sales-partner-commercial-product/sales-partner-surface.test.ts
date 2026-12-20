import assert from "node:assert/strict";
import {
  isMerchantAdminSalesPartnerPath,
  parseSalesPartnerSurfaceChoice,
  resolveSalesPartnerAccessPrefer,
} from "./sales-partner-surface";

assert.equal(parseSalesPartnerSurfaceChoice("commercial"), "commercial");
assert.equal(parseSalesPartnerSurfaceChoice("seller"), "seller");
assert.equal(parseSalesPartnerSurfaceChoice("auto"), null);
assert.equal(isMerchantAdminSalesPartnerPath("/app/sales-partner/sellers"), true);
assert.equal(isMerchantAdminSalesPartnerPath("/app/sales-partner/settings?tab=recruitment"), true);
assert.equal(isMerchantAdminSalesPartnerPath("/app/sales-partner"), false);
assert.equal(isMerchantAdminSalesPartnerPath("/app/sales-partner/marketing"), false);

assert.equal(
  resolveSalesPartnerAccessPrefer({ pathname: "/app/sales-partner" }),
  "auto",
);
assert.equal(
  resolveSalesPartnerAccessPrefer({
    pathname: "/app/sales-partner",
    search: "?surface=commercial",
  }),
  "sales_partner_commercial",
);
assert.equal(
  resolveSalesPartnerAccessPrefer({
    pathname: "/app/sales-partner",
    search: "?surface=seller",
    cookie: "commercial",
  }),
  "auto",
);
assert.equal(
  resolveSalesPartnerAccessPrefer({
    pathname: "/app/sales-partner/marketing",
    cookie: "commercial",
  }),
  "sales_partner_commercial",
);
assert.equal(
  resolveSalesPartnerAccessPrefer({ pathname: "/app/sales-partner/sellers" }),
  "sales_partner_commercial",
);
assert.equal(
  resolveSalesPartnerAccessPrefer({
    pathname: "/app/sales-partner/sellers",
    search: "?surface=seller",
  }),
  "sales_partner_commercial",
);

console.log("sales-partner-surface.test.ts: ok");
