import assert from "node:assert/strict";
import { resolveSalesPartnerCommercialLicenseLevel } from "./sales-partner-license-level";

assert.equal(
  resolveSalesPartnerCommercialLicenseLevel({
    commerce_offer_id: "sales_partner_commercial_starter_month_nok",
  }),
  "starter",
);
assert.equal(
  resolveSalesPartnerCommercialLicenseLevel({
    commerce_offer_id: "sales_partner_commercial_starter_year_nok",
  }),
  "starter",
);
assert.equal(
  resolveSalesPartnerCommercialLicenseLevel({
    commerce_offer_id: "sales_partner_commercial_enterprise_year_nok",
  }),
  "enterprise",
);
assert.equal(
  resolveSalesPartnerCommercialLicenseLevel({
    variant_key: "professional",
  }),
  "professional",
);
assert.equal(
  resolveSalesPartnerCommercialLicenseLevel({
    commerce_offer_id: "sales_partner_commercial_custom_month_nok",
  }),
  null,
);
assert.equal(resolveSalesPartnerCommercialLicenseLevel({}), null);

console.log("sales-partner-license-level.test.ts: ok");
