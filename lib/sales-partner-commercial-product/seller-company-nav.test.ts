import assert from "node:assert/strict";
import {
  buildSellerCompanyNavModel,
  sellerProductMatchesCompanyNav,
  SELLER_COMPANY_NAV_AIPIFY_ID,
  SELLER_COMPANY_NAV_SEARCH_THRESHOLD,
} from "./seller-company-nav";
import {
  resolveSellerAipifyLifecycle,
  sellerAipifyShowsRecruitment,
} from "./seller-aipify-lifecycle";
import {
  buildSellerSalesProductsModel,
  resolveSellerFamilyTitle,
} from "./seller-sales-products";
import { defaultProductCommissionDraft } from "./product-commission-register";
import { buildCspPublicLinkPath } from "@/lib/certified-sales-partner/attribution-policy";

assert.equal(resolveSellerFamilyTitle("kompis_web", "no"), "Kompis Web");
assert.equal(resolveSellerFamilyTitle("kompis_bedrift", "no"), "Kompis Bedrift");
assert.equal(resolveSellerFamilyTitle("kompis_web", "en"), "Kompis Web");
assert.equal(resolveSellerFamilyTitle("kompis_bedrift", "en"), "Kompis Bedrift");
assert.equal(resolveSellerFamilyTitle("sales_partner_commercial", "en"), "Sales Partner");
assert.notEqual(resolveSellerFamilyTitle("kompis_web", "no"), "Pro");
assert.notEqual(resolveSellerFamilyTitle("kompis_bedrift", "no"), "Buddy Business");
assert.equal(resolveSellerFamilyTitle("kompis_web", "nb-NO"), "Kompis Web");
assert.notEqual(resolveSellerFamilyTitle("sales_partner_commercial", "fr"), "Sales Partner");
assert.equal(resolveSellerFamilyTitle("kompis_web", ""), "Kompis Web");
assert.equal(resolveSellerFamilyTitle("kompis_web_extra_domain", "no"), "Ekstra domene");
assert.equal(resolveSellerFamilyTitle("unknown_sku", "no"), "Produkt");
assert.notEqual(resolveSellerFamilyTitle("unknown_sku", "no"), "unknown sku");

const nav = buildSellerCompanyNavModel([
  {
    companyId: "co-1",
    displayName: "Example AS",
    logoUrl: null,
    referralToken: null,
    referralChannel: null,
  },
]);
assert.deepEqual([...nav.tabs], ["all", "aipify", "other"]);
assert.equal(nav.otherCompanies.length, 1);
assert.equal(nav.useSearchableCompanySelector, false);

const many = Array.from({ length: SELLER_COMPANY_NAV_SEARCH_THRESHOLD }, (_, i) => ({
  companyId: `c-${i}`,
  displayName: `Company ${i}`,
  logoUrl: null,
  referralToken: null,
  referralChannel: null,
}));
assert.equal(buildSellerCompanyNavModel(many).useSearchableCompanySelector, true);

assert.equal(
  sellerProductMatchesCompanyNav(SELLER_COMPANY_NAV_AIPIFY_ID, { kind: "aipify" }),
  true,
);
assert.equal(
  sellerProductMatchesCompanyNav("co-1", { kind: "other", companyId: "co-1" }),
  true,
);
assert.equal(
  sellerProductMatchesCompanyNav("co-1", { kind: "aipify" }),
  false,
);

assert.equal(resolveSellerAipifyLifecycle({ partnerStatus: null }), "not_applied");
assert.equal(sellerAipifyShowsRecruitment("not_applied"), true);
assert.equal(sellerAipifyShowsRecruitment("temporarily_unavailable"), false);
assert.equal(
  resolveSellerAipifyLifecycle({ partnerStatus: "under_review" }),
  "application_pending",
);
assert.equal(
  resolveSellerAipifyLifecycle({ partnerStatus: "certification_required" }),
  "application_pending",
);
assert.equal(
  resolveSellerAipifyLifecycle({ partnerStatus: "approved" }),
  "approved_not_certified",
);
assert.equal(
  resolveSellerAipifyLifecycle({
    partnerStatus: "active",
    hasEligibleProductLink: true,
  }),
  "fully_eligible",
);
assert.equal(
  resolveSellerAipifyLifecycle({ partnerStatus: "suspended" }),
  "suspended_or_revoked",
);

const draft = {
  ...defaultProductCommissionDraft(),
  currency: "EUR",
  productName: "Professional",
  publicationStatus: "published" as const,
  referencePriceMajor: 599,
  fixedAmountMajor: null,
  percentRate: null,
  earningTrigger: "first_confirmed_payment" as const,
};
const model = buildSellerSalesProductsModel({
  sellerActive: true,
  trackingReady: true,
  generalReferralToken: "csp-0123456789ab",
  products: [
    {
      id: "kompis_web::pro::month",
      draft,
      sortOrder: 2,
      commissionAuthoritative: false,
      earningTriggerAuthoritative: false,
    },
    {
      id: "kompis_web::starter::month",
      draft: { ...draft, productName: "Starter", fixedAmountMajor: 100 },
      sortOrder: 0,
      commissionAuthoritative: true,
      earningTriggerAuthoritative: false,
    },
  ],
  promoteAllowedByProductKey: { kompis_web: true },
});
assert.equal(model.rows[0]?.name, "Starter");
assert.equal(model.rows[0]?.sortOrder, 0);
assert.equal(model.rows[0]?.earningTrigger, null);
assert.equal(model.rows[1]?.commissionStatus, "missing");
assert.match(
  model.rows[0]?.productLinkPath ?? "",
  /variant=starter&interval=month|interval=month&variant=starter|variant=starter/,
);

const path = buildCspPublicLinkPath({
  code: "csp-0123456789ab",
  productKey: "kompis_web",
  channel: "referral_link",
  variantKey: "pro",
  billingInterval: "year",
});
assert.match(path ?? "", /variant=pro/);
assert.match(path ?? "", /interval=year/);

console.log("seller-company-nav.test.ts: ok");
