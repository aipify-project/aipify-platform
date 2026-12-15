import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  WIX_APPROVED_RULES,
  WIX_BILLING_APPROVAL,
  assertWixDowngradeAllowed,
  buildTenantBillingBinding,
  computeWixRevenueShare,
  preventDuplicateEntitlement,
  resolveCheckoutRoute,
  syncEntitlementFromWixPlan,
  verifyWixWebhookJwt,
  wixCancellationInstructionsKey,
} from "./wix-billing";

describe("Wix Connect billing enterprise V1", () => {
  it("encodes Erel clarification without live activation", () => {
    assert.equal(WIX_BILLING_APPROVAL.caseId, "3000519850");
    assert.equal(WIX_BILLING_APPROVAL.clarificationReceived, true);
    assert.equal(WIX_BILLING_APPROVAL.liveActivationAuthorized, false);
    assert.equal(WIX_APPROVED_RULES.supportsDowngrades, false);
    assert.equal(WIX_APPROVED_RULES.cancellationMustUseWix, true);
    assert.equal(WIX_APPROVED_RULES.stripeCommissionRulesDoNotAutoApply, true);
  });

  it("routes Wix-acquired paid features to Wix Checkout and preserves Stripe elsewhere", () => {
    const wixPaid = resolveCheckoutRoute({
      acquisitionSource: "wix_app_market",
      featureKind: "wix_app_paid_feature",
      existingStripeSubscriptionActive: false,
    });
    assert.equal(wixPaid.ok, true);
    if (wixPaid.ok) assert.equal(wixPaid.route, "wix_checkout");

    const unrelated = resolveCheckoutRoute({
      acquisitionSource: "wix_app_market",
      featureKind: "unrelated_aipify_product",
      existingStripeSubscriptionActive: false,
    });
    assert.equal(unrelated.ok, true);
    if (unrelated.ok) assert.equal(unrelated.route, "stripe_checkout");

    const existing = resolveCheckoutRoute({
      acquisitionSource: "direct_aipify",
      featureKind: "existing_stripe_renewal",
      existingStripeSubscriptionActive: true,
    });
    assert.equal(existing.ok, true);
    if (existing.ok) assert.equal(existing.route, "preserve_existing_stripe");
  });

  it("blocks unsupported Wix downgrades", () => {
    const blocked = assertWixDowngradeAllowed({
      previousVendorProductId: "pro",
      nextVendorProductId: "solo",
      previousCapacityMax: 50,
      nextCapacityMax: 5,
      previousTierRank: 3,
      nextTierRank: 1,
    });
    assert.equal(blocked.ok, false);
    const upgrade = assertWixDowngradeAllowed({
      previousVendorProductId: "solo",
      nextVendorProductId: "pro",
      previousCapacityMax: 5,
      nextCapacityMax: 50,
      previousTierRank: 1,
      nextTierRank: 3,
    });
    assert.equal(upgrade.ok, true);
  });

  it("computes Wix revenue share without Stripe commission rules", () => {
    const year1 = computeWixRevenueShare({
      firstBillingAtIso: "2026-01-01T00:00:00.000Z",
      eventAtIso: "2026-06-01T00:00:00.000Z",
      grossMinor: 10000,
    });
    assert.equal(year1.developerPct, 100);
    assert.equal(year1.wixPct, 0);
    assert.equal(year1.stripeCommissionRulesApplied, false);

    const year2 = computeWixRevenueShare({
      firstBillingAtIso: "2024-01-01T00:00:00.000Z",
      eventAtIso: "2026-06-01T00:00:00.000Z",
      grossMinor: 10000,
    });
    assert.equal(year2.developerPct, 80);
    assert.equal(year2.wixPct, 20);
  });

  it("prevents duplicate entitlements and keeps drafts inactive", () => {
    const binding = buildTenantBillingBinding({
      tenantId: "ten_1",
      acquisitionSource: "wix_app_market",
      existingStripeSubscriptionActive: false,
      wixInstanceId: "inst_wix",
    });
    assert.equal(binding.billingProvider, "wix_billing");
    const dup = preventDuplicateEntitlement({
      tenantId: "ten_1",
      productKey: "aipify_booking",
      existingActiveEntitlement: true,
      incomingProvider: "wix_billing",
    });
    assert.equal(dup.ok, true);
    if (dup.ok) assert.equal(dup.action, "reuse_existing");

    const draft = syncEntitlementFromWixPlan({
      binding,
      vendorProductId: "sku_1",
      cycle: "MONTHLY",
      expiresOnIso: null,
      mappedProductKey: "aipify_booking",
      mappedTier: "solo",
      mappedMaxObjects: 5,
      operationalAcceptance: false,
    });
    assert.equal(draft.ok, true);
    if (draft.ok) {
      assert.equal(draft.entitlementDraft.active, false);
      assert.equal(draft.entitlementDraft.checkoutOpen, false);
    }
  });

  it("fails closed on webhook JWT until credentials YES", () => {
    const denied = verifyWixWebhookJwt({
      rawBody: "jwt.token.here",
      publicKeyPem: null,
      liveCredentialsAuthorized: false,
    });
    assert.equal(denied.ok, false);
    assert.equal(wixCancellationInstructionsKey().includes("cancellationInstructions"), true);
  });
});
