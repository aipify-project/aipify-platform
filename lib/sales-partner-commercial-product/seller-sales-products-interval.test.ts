import assert from "node:assert/strict";
import { defaultProductCommissionDraft } from "./product-commission-register";
import {
  buildSellerSalesProductsModel,
  groupSellerSalesRowsForSelectedInterval,
} from "./seller-sales-products";

function draft(partial: Record<string, unknown> = {}) {
  return {
    ...defaultProductCommissionDraft(),
    publicationStatus: "published" as const,
    currency: "NOK",
    mode: "fixed" as const,
    ...partial,
  };
}

const model = buildSellerSalesProductsModel({
  sellerActive: true,
  trackingReady: true,
  generalReferralToken: "csp-0123456789ab",
  referralChannel: "referral_link",
  promoteAllowedByProductKey: { kompis_web: true, kompis_bedrift: true },
  locale: "no",
  products: [
    {
      id: "kompis_web::standard::month",
      draft: draft({
        productName: "Standard",
        referencePriceMajor: 599,
        fixedAmountMajor: 599,
        earningTrigger: "second_paid_period",
      }),
      commissionAuthoritative: true,
      earningTriggerAuthoritative: true,
      sortOrder: 0,
    },
    {
      id: "kompis_web::standard::year",
      draft: draft({
        productName: "Standard",
        referencePriceMajor: 5990,
        fixedAmountMajor: 1200,
        earningTrigger: "first_confirmed_payment",
      }),
      commissionAuthoritative: true,
      earningTriggerAuthoritative: true,
      sortOrder: 0,
    },
    {
      id: "kompis_web::pro::month",
      draft: draft({
        productName: "Pro",
        referencePriceMajor: 1199,
        fixedAmountMajor: 1000,
      }),
      commissionAuthoritative: true,
      sortOrder: 1,
    },
    {
      id: "kompis_bedrift::solo::year",
      draft: draft({
        productName: "Solo",
        referencePriceMajor: 2400,
        fixedAmountMajor: 0,
      }),
      commissionAuthoritative: true,
      sortOrder: 0,
    },
    {
      id: "kompis_bedrift::team::month",
      draft: draft({
        productName: "Team",
        referencePriceMajor: 199,
      }),
      commissionAuthoritative: false,
      sortOrder: 1,
    },
    {
      id: "kompis_web::unavailable::month",
      draft: draft({
        productName: "Unavailable",
        referencePriceMajor: null,
      }),
      availabilityStatus: "variants_unavailable",
      commissionAuthoritative: false,
      sortOrder: 9,
    },
    {
      id: "sales_partner::once::one_time",
      companyId: "merchant-1",
      draft: draft({
        productName: "One-time pack",
        referencePriceMajor: 499,
        fixedAmountMajor: 50,
        isSubscriptionProduct: false,
        earningTrigger: "first_confirmed_payment",
      }),
      commissionAuthoritative: true,
      earningTriggerAuthoritative: true,
      sortOrder: 0,
    },
  ],
});

const monthRows = groupSellerSalesRowsForSelectedInterval(model.rows, "month");
const yearRows = groupSellerSalesRowsForSelectedInterval(model.rows, "year");

const standardMonth = monthRows.find((row) => row.variantKey === "standard" && row.productKey === "kompis_web");
const standardYear = yearRows.find((row) => row.variantKey === "standard" && row.productKey === "kompis_web");
assert.ok(standardMonth);
assert.ok(standardYear);
assert.equal(monthRows.filter((row) => row.productKey === "kompis_web" && row.variantKey === "standard").length, 1);
assert.match(standardMonth?.referencePriceLabel ?? "", /599/);
assert.match(standardYear?.referencePriceLabel ?? "", /5.?990|5990/);
assert.equal(standardMonth?.monthCommission.amountLabel.includes("599"), true);
assert.match(standardMonth?.yearCommission.amountLabel ?? "", /1.?200/);
assert.equal(standardYear?.monthCommission.amountLabel, standardMonth?.monthCommission.amountLabel);
assert.equal(standardYear?.yearCommission.amountLabel, standardMonth?.yearCommission.amountLabel);
assert.match(standardMonth?.productLinkPath ?? "", /interval=month/);
assert.match(standardYear?.productLinkPath ?? "", /interval=year/);
assert.doesNotMatch(standardYear?.productLinkPath ?? "", /interval=month/);
assert.equal(standardMonth?.yearCommission.amountLabel.includes(String((599 * 12))), false);

const proMonth = monthRows.find((row) => row.variantKey === "pro");
const proYear = yearRows.find((row) => row.variantKey === "pro");
assert.equal(proMonth?.yearCommission.variantPresent, false);
assert.equal(proYear?.yearCommission.variantPresent, false);
assert.equal(proYear?.referencePriceLabel, null);
assert.equal(proYear?.productLinkPath, "");
assert.equal(proYear?.canPromote, false);
assert.match(proMonth?.monthCommission.amountLabel ?? "", /1.?000/);

const soloMonth = monthRows.find((row) => row.variantKey === "solo");
const soloYear = yearRows.find((row) => row.variantKey === "solo");
assert.equal(soloMonth?.monthCommission.variantPresent, false);
assert.equal(soloYear?.yearCommission.status, "zero");
assert.match(soloYear?.yearCommission.zeroLabel ?? "", /0/);
assert.equal(soloMonth?.referencePriceLabel, null);
assert.equal(soloYear?.canPromote, true);

const team = monthRows.find((row) => row.variantKey === "team");
assert.equal(team?.monthCommission.status, "missing");
assert.equal(team?.yearCommission.variantPresent, false);

const failed = monthRows.find((row) => row.variantKey === "unavailable");
assert.equal(failed?.monthCommission.readFailed, true);
assert.equal(failed?.monthCommission.zeroLabel, "");
assert.notEqual(failed?.monthCommission.status, "zero");

const oneTimeMonth = monthRows.find((row) => row.companyId === "merchant-1");
const oneTimeYear = yearRows.find((row) => row.companyId === "merchant-1");
assert.equal(oneTimeMonth?.monthCommission.status, "configured");
assert.equal(oneTimeMonth?.yearCommission.variantPresent, false);
assert.equal(oneTimeYear?.productLinkPath, oneTimeMonth?.productLinkPath);
assert.equal(oneTimeMonth?.monthCommission.frequencyKey, "one_time");

assert.equal(
  monthRows.some((row) => row.companyId === "merchant-1") &&
    monthRows.some((row) => row.companyId === "aipify"),
  true,
);

const uncertified = buildSellerSalesProductsModel({
  sellerActive: true,
  trackingReady: true,
  generalReferralToken: "csp-0123456789ab",
  referralChannel: "referral_link",
  promoteAllowedByProductKey: { kompis_web: false },
  certificationStatusByProductKey: { kompis_web: "pending" },
  locale: "no",
  products: [
    {
      id: "kompis_web::standard::month",
      draft: draft({
        productName: "Standard",
        referencePriceMajor: 599,
        fixedAmountMajor: 599,
      }),
      commissionAuthoritative: true,
    },
    {
      id: "kompis_web::standard::year",
      draft: draft({
        productName: "Standard",
        referencePriceMajor: 5990,
        fixedAmountMajor: 1200,
      }),
      commissionAuthoritative: true,
    },
  ],
});
const uncertifiedMonth = groupSellerSalesRowsForSelectedInterval(uncertified.rows, "month")[0];
const uncertifiedYear = groupSellerSalesRowsForSelectedInterval(uncertified.rows, "year")[0];
assert.equal(uncertifiedMonth?.canPromote, false);
assert.equal(uncertifiedYear?.canPromote, false);
assert.equal(uncertifiedMonth?.productLinkPath, "");
assert.equal(uncertifiedYear?.productLinkPath, "");
assert.equal(uncertifiedMonth?.monthCommission.variantPresent, true);
assert.equal(uncertifiedMonth?.yearCommission.variantPresent, true);

console.log("seller-sales-products-interval.test.ts: ok");
