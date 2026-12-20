import assert from "node:assert/strict";
import {
  canonicalizeSellerJourneyPath,
  mapGrowthPartnerPathToSellerPanel,
  SELLER_ACADEMY_ROUTE,
  SELLER_PANEL_ROUTE,
  SELLER_PAYOUT_ROUTE,
  withSellerJourneyLocale,
} from "./canonical-seller-destination";

assert.equal(canonicalizeSellerJourneyPath("/app/growth-partner"), SELLER_PANEL_ROUTE);
assert.equal(canonicalizeSellerJourneyPath("/app/growth-partner/training"), SELLER_ACADEMY_ROUTE);
assert.equal(canonicalizeSellerJourneyPath("/app/growth-partner/payouts"), SELLER_PAYOUT_ROUTE);
assert.equal(canonicalizeSellerJourneyPath("/app/growth-partner-operations"), SELLER_PANEL_ROUTE);
assert.equal(canonicalizeSellerJourneyPath("/partners"), SELLER_PANEL_ROUTE);
assert.equal(canonicalizeSellerJourneyPath("/partners/account/profile?tab=payout"), SELLER_PAYOUT_ROUTE);
assert.equal(canonicalizeSellerJourneyPath("/partners/settlement"), "/app/sales-partner/commissions");
assert.equal(canonicalizeSellerJourneyPath("/partners/academy/training"), SELLER_ACADEMY_ROUTE);
assert.equal(canonicalizeSellerJourneyPath("/partners/referrals/links"), "/app/sales-partner/links");
assert.equal(canonicalizeSellerJourneyPath("/register/workspace"), SELLER_PANEL_ROUTE);
assert.equal(canonicalizeSellerJourneyPath("/app/account/invoices"), SELLER_PAYOUT_ROUTE);
assert.equal(
  canonicalizeSellerJourneyPath("/app/settings/billing/invoice-details"),
  SELLER_PAYOUT_ROUTE,
);
assert.equal(canonicalizeSellerJourneyPath("/app/sales-partner/academy"), "/app/sales-partner/academy");
assert.equal(mapGrowthPartnerPathToSellerPanel("/app/growth-partner/academy", "lang=no"), `${SELLER_ACADEMY_ROUTE}?lang=no`);
assert.equal(withSellerJourneyLocale(SELLER_PANEL_ROUTE, "sv"), `${SELLER_PANEL_ROUTE}?lang=sv`);
assert.equal(canonicalizeSellerJourneyPath("/app/sales-partner?lang=da"), "/app/sales-partner?lang=da");

console.log("canonical-seller-destination.test.ts: ok");
