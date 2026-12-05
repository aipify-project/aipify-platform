import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertGlobalPromotionRequiresHumanReview,
  assertIntelligenceEnvironmentType,
  assertIntelligencePromotePayloadMetadataOnly,
  isIntelligenceSettingsInformational,
  requiresTenantIsolation,
} from "./intelligence-policy-contract";

test("Intelligence Settings remain informational (not Core enforcement)", () => {
  assert.equal(isIntelligenceSettingsInformational(), true);
});

test("enterprise and customer require tenant isolation", () => {
  assert.equal(requiresTenantIsolation("enterprise"), true);
  assert.equal(requiresTenantIsolation("customer"), true);
  assert.equal(requiresTenantIsolation("global"), false);
  assert.equal(requiresTenantIsolation("internal"), false);
});

test("unknown environment type fails closed", () => {
  assert.equal(assertIntelligenceEnvironmentType("staging").ok, false);
  assert.equal(assertIntelligenceEnvironmentType("global").ok, true);
});

test("promote payload rejects forbidden content keys", () => {
  const bad = assertIntelligencePromotePayloadMetadataOnly({
    pattern_id: "x",
    email_body: "secret",
  });
  assert.equal(bad.ok, false);
  const good = assertIntelligencePromotePayloadMetadataOnly({
    pattern_id: "x",
    environment_type: "global",
  });
  assert.equal(good.ok, true);
});

test("global promotion requires admin + human review", () => {
  assert.equal(
    assertGlobalPromotionRequiresHumanReview({
      targetEnvironment: "global",
      humanReviewRecorded: false,
      actorIsPlatformAdmin: true,
    }).ok,
    false,
  );
  assert.equal(
    assertGlobalPromotionRequiresHumanReview({
      targetEnvironment: "global",
      humanReviewRecorded: true,
      actorIsPlatformAdmin: false,
    }).ok,
    false,
  );
  assert.equal(
    assertGlobalPromotionRequiresHumanReview({
      targetEnvironment: "global",
      humanReviewRecorded: true,
      actorIsPlatformAdmin: true,
    }).ok,
    true,
  );
});
