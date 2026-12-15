import assert from "node:assert/strict";
import {
  advanceMarketingCampaign,
  assertMarketingUnsubscribeHonored,
  createMarketingCampaignDraft,
  marketingCampaignDeliveryEvidence,
  previewMarketingAudience,
} from "./index";

const draft = createMarketingCampaignDraft({
  kind: "upgrade",
  name: "Capacity upgrade",
  locale: "en",
  intro: "Upgrade campaign fixture.",
  segmentIds: ["capacity_near_limit", "app_customers_eligible"],
});
assert.equal(draft.sendArmed, false);
assert.equal(draft.scheduleActivated, false);
assert.equal(draft.attribution.sellerCommissionOverwriteForbidden, true);

const approved = advanceMarketingCampaign(draft, "approved");
assert.equal(approved.lifecycle, "approved");
assert.equal(approved.sendArmed, false);

const preview = previewMarketingAudience([
  {
    recipientRef: "a",
    addressKey: "a@example.com",
    locale: "en",
    segments: ["app_customers_eligible"],
    consent: {
      marketingPermission: true,
      unsubscribed: false,
      suppressed: false,
      suppressionReason: null,
    },
    isExternalMerchantSellerOnly: false,
  },
  {
    recipientRef: "b",
    addressKey: "b@example.com",
    locale: "en",
    segments: ["app_customers_eligible"],
    consent: {
      marketingPermission: true,
      unsubscribed: true,
      suppressed: false,
      suppressionReason: null,
    },
    isExternalMerchantSellerOnly: false,
  },
]);
assert.equal(preview.eligibleCount, 1);
assert.equal(preview.excludedUnsubscribed, 1);
assert.equal(preview.eligibleCountVerified, false);

assert.equal(
  assertMarketingUnsubscribeHonored(
    {
      recipientRef: "b",
      addressKey: "b@example.com",
      locale: "en",
      segments: [],
      consent: {
        marketingPermission: true,
        unsubscribed: true,
        suppressed: false,
        suppressionReason: null,
      },
      isExternalMerchantSellerOnly: false,
    },
    "marketing",
  ),
  false,
);
assert.equal(
  assertMarketingUnsubscribeHonored(
    {
      recipientRef: "b",
      addressKey: "b@example.com",
      locale: "en",
      segments: [],
      consent: {
        marketingPermission: true,
        unsubscribed: true,
        suppressed: false,
        suppressionReason: null,
      },
      isExternalMerchantSellerOnly: false,
    },
    "security",
  ),
  true,
);

const evidence = marketingCampaignDeliveryEvidence(approved);
assert.equal(evidence.evidenceVerified, false);

console.log("communication/marketing-center.test.ts: ok");
