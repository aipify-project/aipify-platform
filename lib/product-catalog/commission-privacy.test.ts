import assert from "node:assert/strict";
import {
  assertAppCustomerPayloadHasNoCommission,
  COMMISSION_PRIVACY_AUDIENCE,
  stripCommissionForAppCustomer,
  variantPricesContainCommission,
} from "./commission-privacy";
import { toAppStorefrontProduct } from "./app-storefront-view-model";
import { buildUnifiedCatalog, filterAppStoreProducts } from "./merge";
import { VARIANT_COMMISSION_PERCENT_BASIS } from "./variant-commission";

assert.equal(COMMISSION_PRIVACY_AUDIENCE.appCustomer, "forbidden");

const catalog = buildUnifiedCatalog({
  locale: "en",
  coreChannelApplied: true,
  coreProducts: [
    {
      id: "uuid-web",
      productKey: "kompis_web",
      currency: "NOK",
      fixedCommissionAmount: 500,
      published: true,
      publishApp: true,
      publishSale: true,
      productType: "main",
      categoryId: "kompis",
      dependsOnProductKeys: [],
    },
  ],
});

const web = filterAppStoreProducts(catalog).find((p) => p.productKey === "kompis_web");
assert.ok(web);
assert.equal(web!.commission.kind, "fixed");

const withVariantCommission = {
  ...web!,
  variants: [
    {
      variantKey: "starter",
      productKey: "kompis_web",
      adminName: "Starter",
      customerLabel: "Starter",
      sortOrder: 1,
      active: true,
      recommended: true,
      quotaValue: null,
      quotaUnit: null,
      quotaKind: "none" as const,
      annualRenewsQuotaMonthly: false,
      features: [],
      monthlyPrice: {
        currency: "NOK",
        amountMajor: 499,
        amountMinor: 49900,
        interval: "month" as const,
        vatLabel: "exclusive" as const,
        providerPriceId: null,
        purchasable: false,
        commission: {
          active: true,
          model: "fixed" as const,
          amountMajor: 500,
          ratePct: null,
          currency: "NOK",
          percentBasis: VARIANT_COMMISSION_PERCENT_BASIS,
        },
      },
      yearlyPrice: null,
      oneTimePrice: null,
    },
  ],
};

assert.equal(variantPricesContainCommission(withVariantCommission.variants), true);

const stripped = stripCommissionForAppCustomer(withVariantCommission);
assert.equal(stripped.commission.kind, "unknown");
assert.equal(variantPricesContainCommission(stripped.variants), false);
assert.equal(withVariantCommission.commission.kind, "fixed");

const leak = assertAppCustomerPayloadHasNoCommission([withVariantCommission]);
assert.equal(leak.ok, false);

const clean = assertAppCustomerPayloadHasNoCommission([stripped]);
assert.equal(clean.ok, true);

const storefront = toAppStorefrontProduct(withVariantCommission);
assert.ok(!("commission" in storefront));
assert.equal(variantPricesContainCommission(storefront.variants), false);

console.log("commission-privacy.test.ts: ok");
