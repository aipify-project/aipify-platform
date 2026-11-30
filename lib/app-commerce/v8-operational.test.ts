import assert from "node:assert/strict";
import {
  validatePlatformProductDraft,
  planPlatformStripeProductBind,
  resolveCatalogSurfaceActions,
  PLATFORM_PRODUCT_ADMIN_WRITES_ACTIVATED,
} from "./platform-product-admin-contract";
import {
  DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT,
  decideDesignPackAddonPublish,
  isDesignPackForbiddenHardcodedPrice,
} from "./design-pack-addon-contract";
import {
  prepareCommercialEmailEvent,
  assertCommercialEmailNotSent,
  COMMERCIAL_EMAIL_TRANSPORT_ALLOWED,
} from "./commercial-email-events";
import { executeSalesPartnerSubscriptionOps, SUBSCRIPTION_MUTATIONS_ACTIVATED } from "./subscription-ops";
import { DESIGN_PACK_AGENT1_CONTRACT } from "@/lib/kompis-design-pack/agent1-contract";

assert.equal(PLATFORM_PRODUCT_ADMIN_WRITES_ACTIVATED, false);
assert.equal(SUBSCRIPTION_MUTATIONS_ACTIVATED, false);
assert.equal(COMMERCIAL_EMAIL_TRANSPORT_ALLOWED, false);
assert.equal(DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT.priceApproved, true);
assert.equal(DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT.approvedAmountMinorNokExVat, 24900);
assert.equal(DESIGN_PACK_ADDON_COMMERCIAL_CONTRACT.stripeBindAllowed, false);
assert.equal(isDesignPackForbiddenHardcodedPrice(24900), true);
assert.equal(decideDesignPackAddonPublish().allowed, false);
assert.equal(
  DESIGN_PACK_AGENT1_CONTRACT.openYesId,
  "YES_STAGING_DESIGN_PACK_SITE_SCOPED_ENTITLEMENT_WRITER_V1",
);
assert.equal(
  DESIGN_PACK_AGENT1_CONTRACT.openYesIds.stripeBind,
  "YES_DESIGN_PACK_STRIPE_BIND",
);

const draftOk = validatePlatformProductDraft({
  productKey: "sales_partner_commercial",
  title: "Sales Partner",
  variants: [
    {
      variantKey: "starter_month",
      billingKind: "month",
      amountMinor: 49900,
      currency: "NOK",
      commissionAmountMinor: 0,
      commissionModel: "fixed",
      licenseLevelKey: "starter",
      maxActiveSellers: 10,
    },
  ],
  channels: ["both"],
  status: "draft",
});
assert.equal(draftOk.ok, true);

const publishBadAmount = validatePlatformProductDraft({
  productKey: "sales_partner_commercial",
  title: "Sales Partner",
  variants: [
    {
      variantKey: "starter_month",
      billingKind: "month",
      amountMinor: 100,
      currency: "NOK",
      commissionAmountMinor: null,
      commissionModel: "none",
      licenseLevelKey: "starter",
    },
  ],
  channels: ["app_buy"],
  status: "published",
});
assert.equal(publishBadAmount.ok, false);

const customPriced = validatePlatformProductDraft({
  productKey: "sales_partner_commercial",
  title: "Sales Partner",
  variants: [
    {
      variantKey: "custom",
      billingKind: "month",
      amountMinor: 99900,
      currency: "NOK",
      commissionAmountMinor: null,
      commissionModel: "none",
      licenseLevelKey: "custom",
    },
  ],
  channels: ["app_buy"],
  status: "draft",
});
assert.equal(customPriced.ok, false);

const stripePlan = planPlatformStripeProductBind({
  productKey: "sales_partner_commercial",
  expectedEnvironment: "test",
});
assert.equal(stripePlan.allowedNow, false);

const surfaces = resolveCatalogSurfaceActions({
  channels: ["both"],
  purchasable: true,
  checkoutGateOpen: false,
});
assert.equal(surfaces.appAction, "hidden");
assert.equal(surfaces.sellerAction, "info_share");

const upgrade = executeSalesPartnerSubscriptionOps({
  action: "upgrade",
  from: "starter",
  to: "business",
});
assert.equal(upgrade.ok, true);
if (upgrade.ok) {
  assert.equal(upgrade.mutated, false);
  assert.equal(upgrade.message, "decision_ready_mutation_gated");
  assert.ok(upgrade.notice?.maxActiveSellers === 50);
}

const overCap = executeSalesPartnerSubscriptionOps({
  action: "downgrade",
  from: "business",
  to: "starter",
  activeSellerCount: 20,
});
assert.equal(overCap.ok, false);

const email = prepareCommercialEmailEvent({
  event: "commerce_purchase_confirmed",
  locale: "en",
  tenantRef: "tenant_ref",
  recipientRef: "recipient_ref",
  correlationId: "corr_1",
});
assert.equal(email.deliveryAllowed, false);
assert.equal(email.tracking.footerPath, "/product-of-aipify");
assertCommercialEmailNotSent();

console.log("v8-operational.test.ts: ok");
