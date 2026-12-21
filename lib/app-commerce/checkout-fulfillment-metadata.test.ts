import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildCheckoutFulfillmentMetadata,
  resolveCheckoutFulfillmentVariant,
} from "./checkout-fulfillment-metadata";

test("stamps Sales Partner monthly and yearly levels from offer id", () => {
  assert.equal(
    resolveCheckoutFulfillmentVariant({
      productKey: "sales_partner_commercial",
      offerId: "sales_partner_commercial_starter_year_nok",
    }),
    "starter",
  );
  assert.deepEqual(
    buildCheckoutFulfillmentMetadata({
      productKey: "sales_partner_commercial",
      offerId: "sales_partner_commercial_enterprise_month_nok",
    }),
    { variant_key: "enterprise", license_level_key: "enterprise" },
  );
});

test("stamps Kompis Web and Bedrift variants from offer id", () => {
  assert.deepEqual(
    buildCheckoutFulfillmentMetadata({
      productKey: "kompis_web",
      offerId: "kompis_web_pro_year_nok",
    }),
    { variant_key: "pro" },
  );
  assert.equal(
    resolveCheckoutFulfillmentVariant({
      productKey: "kompis_bedrift",
      offerId: "kompis_bedrift_professional_month_nok",
    }),
    "professional",
  );
});

test("keeps custom Sales Partner, extras, and later products unstamped", () => {
  assert.equal(
    resolveCheckoutFulfillmentVariant({
      productKey: "sales_partner_commercial",
      offerId: "sales_partner_commercial_custom_month_nok",
      variantKey: "custom",
    }),
    null,
  );
  assert.deepEqual(
    buildCheckoutFulfillmentMetadata({
      productKey: "kompis_web_extra_standard",
      offerId: "kompis_web_extra_standard_month_nok",
      variantKey: "extra_standard",
    }),
    {},
  );
  assert.equal(
    resolveCheckoutFulfillmentVariant({
      productKey: "design_pack",
      offerId: "design_pack_one_time_nok",
    }),
    null,
  );
});

test("checkout writer stamps fulfillment metadata after the published offer is matched", () => {
  const source = readFileSync(new URL("./create-commerce-checkout.ts", import.meta.url), "utf8");
  assert.match(source, /buildCheckoutFulfillmentMetadata/);
  assert.ok(source.indexOf("findPublishedOffer") < source.indexOf("buildCheckoutFulfillmentMetadata"));
});
