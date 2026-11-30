import assert from "node:assert/strict";
import {
  SHARED_MARKETING_E2E_CASES,
  STAGING_E2E_FIXTURE_IDS,
  evaluateChannelReady,
  API_ERROR_CODES,
} from "./e2e-matrix";
import {
  SHARED_MARKETING_WRITES_ACTIVATED,
  SHARED_MARKETING_PUBLISH_ACTIVATED,
  SHARED_MARKETING_STORAGE_ACTIVATED,
  validateSharedMarketingAssetUpload,
  buildChannelReferralHref,
} from "./channel-formats";

assert.equal(SHARED_MARKETING_E2E_CASES.length, 10);
assert.equal(SHARED_MARKETING_WRITES_ACTIVATED, false);
assert.equal(SHARED_MARKETING_PUBLISH_ACTIVATED, false);
assert.equal(SHARED_MARKETING_STORAGE_ACTIVATED, false);

assert.match(STAGING_E2E_FIXTURE_IDS.tenantAOrg, /^00000000-/);
assert.notEqual(STAGING_E2E_FIXTURE_IDS.tenantAOrg, STAGING_E2E_FIXTURE_IDS.tenantBOrg);

const ready = evaluateChannelReady({
  packageStatus: "published",
  formatValidated: true,
  channelSupportedByAsset: true,
  approvedCopyPresent: true,
  sellerEligible: true,
  sellerSuspended: false,
});
assert.equal(ready.ready, true);

const draft = evaluateChannelReady({
  packageStatus: "draft",
  formatValidated: true,
  channelSupportedByAsset: true,
  approvedCopyPresent: true,
  sellerEligible: true,
  sellerSuspended: false,
});
assert.equal(draft.ready, false);
assert.equal(draft.reason, "draft_hidden");

const withdrawn = evaluateChannelReady({
  packageStatus: "withdrawn",
  formatValidated: true,
  channelSupportedByAsset: true,
  approvedCopyPresent: true,
  sellerEligible: true,
  sellerSuspended: false,
});
assert.equal(withdrawn.reason, "withdrawn");

const suspended = evaluateChannelReady({
  packageStatus: "published",
  formatValidated: true,
  channelSupportedByAsset: true,
  approvedCopyPresent: true,
  sellerEligible: true,
  sellerSuspended: true,
});
assert.equal(suspended.reason, "seller_suspended");

const bad = validateSharedMarketingAssetUpload({
  formatKey: "img_300x250",
  mimeType: "application/pdf",
  byteSize: 1000,
  widthPx: 300,
  heightPx: 250,
  mediaKind: "still_image",
});
assert.equal(bad.ok, false);

const crossTenantHref = buildChannelReferralHref({
  destinationBaseUrl: "https://shop.example/p",
  sellerToken: "tok_ok_01",
  channel: "facebook",
});
assert.ok(crossTenantHref);
assert.equal(crossTenantHref!.includes(STAGING_E2E_FIXTURE_IDS.tenantAOrg), false);

assert.equal(API_ERROR_CODES.forbidden_cross_tenant, "forbidden_cross_tenant");
assert.equal(API_ERROR_CODES.writer_not_activated, "shared_marketing_writer_not_activated");

console.log("e2e-matrix.test.ts: ok");
