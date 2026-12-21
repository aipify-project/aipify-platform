import assert from "node:assert/strict";
import {
  kompisPaidThroughAt,
  resolveKompisPaidLicense,
} from "./kompis-paid-license-level";

assert.deepEqual(
  resolveKompisPaidLicense({
    product_key: "kompis_web",
    commerce_offer_id: "kompis_web_standard_month_nok",
  }),
  { productKey: "kompis_web", plan: "standard", interval: "month" },
);
assert.deepEqual(
  resolveKompisPaidLicense({
    product_key: "website_kompis",
    variant_key: "pro",
    billing_interval: "annual",
  }),
  { productKey: "kompis_web", plan: "pro", interval: "year" },
);
assert.deepEqual(
  resolveKompisPaidLicense({
    product_key: "kompis_bedrift",
    commerce_offer_id: "kompis_bedrift_professional_year_nok",
  }),
  { productKey: "kompis_bedrift", variant: "professional", interval: "year" },
);
assert.equal(
  resolveKompisPaidLicense({
    product_key: "kompis_web",
    commerce_offer_id: "kompis_web_extra_standard_month_nok",
  }),
  null,
);
assert.equal(
  resolveKompisPaidLicense({
    product_key: "kompis_bedrift",
    variant_key: "extra_employee",
    billing_interval: "month",
  }),
  null,
);
assert.equal(
  resolveKompisPaidLicense({
    product_key: "sales_partner_commercial",
    commerce_offer_id: "sales_partner_commercial_starter_month_nok",
  }),
  null,
);

const from = new Date("2026-12-21T00:00:00.000Z");
assert.equal(kompisPaidThroughAt("month", from), "2027-01-21T00:00:00.000Z");
assert.equal(kompisPaidThroughAt("year", from), "2027-12-21T00:00:00.000Z");

console.log("kompis-paid-license-level ok");
