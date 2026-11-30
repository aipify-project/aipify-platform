import assert from "node:assert/strict";
import {
  SHARED_MARKETING_CHANNELS,
  SHARED_MARKETING_FORMATS,
  SHARED_MARKETING_WRITES_ACTIVATED,
  SHARED_MARKETING_PUBLISH_ACTIVATED,
  validateSharedMarketingAssetUpload,
  buildChannelReferralHref,
  buildSharedMarketingPublishEvent,
} from "./channel-formats";

assert.equal(SHARED_MARKETING_WRITES_ACTIVATED, false);
assert.equal(SHARED_MARKETING_PUBLISH_ACTIVATED, false);
assert.equal(SHARED_MARKETING_CHANNELS.length, 9);
assert.equal(SHARED_MARKETING_FORMATS.length, 9);

for (const ch of SHARED_MARKETING_CHANNELS) {
  assert.equal(ch.supportsDirectPublish, false);
}

const ok = validateSharedMarketingAssetUpload({
  formatKey: "img_1200x628",
  mimeType: "image/png",
  byteSize: 120_000,
  widthPx: 1200,
  heightPx: 628,
  mediaKind: "still_image",
});
assert.equal(ok.ok, true);

const badDim = validateSharedMarketingAssetUpload({
  formatKey: "img_1080x1080",
  mimeType: "image/jpeg",
  byteSize: 10_000,
  widthPx: 100,
  heightPx: 100,
  mediaKind: "still_image",
});
assert.equal(badDim.ok, false);

const href = buildChannelReferralHref({
  destinationBaseUrl: "https://shop.example/offer",
  sellerToken: "tok_seller_01",
  channel: "instagram",
  campaignKey: "spring",
});
assert.ok(href);
assert.match(href!, /aipify_sp=tok_seller_01/);
assert.match(href!, /aipify_ch=instagram/);
assert.doesNotMatch(href!, /@|password|secret/i);

const badHttp = buildChannelReferralHref({
  destinationBaseUrl: "http://shop.example",
  sellerToken: "tok_seller_01",
  channel: "x",
});
assert.equal(badHttp, null);

const evt = buildSharedMarketingPublishEvent({
  ownerTenantId: "11111111-1111-1111-1111-111111111111",
  programKind: "tenant_commercial",
  programId: "22222222-2222-2222-2222-222222222222",
  packageId: "33333333-3333-3333-3333-333333333333",
  versionNo: 2,
  locale: "no",
});
assert.equal(evt.eventType, "shared_marketing.package_published");
assert.match(evt.dedupeKey, /sm_pub/);
assert.match(evt.sellerDeepLinkPath, /package=/);

console.log("channel-formats.test.ts: ok");
