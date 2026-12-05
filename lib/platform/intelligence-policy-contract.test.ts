import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertGlobalPromotionRequiresHumanReview,
  assertIntelligenceEnvironmentType,
  assertIntelligencePatternIngest,
  assertIntelligencePromotePayloadMetadataOnly,
  assertIntelligenceReviewAction,
  isIntelligenceSettingsInformational,
  listIntelligencePolicyEnforcementGates,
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

test("ingest fails closed on unknown consent for customer scope", () => {
  const denied = assertIntelligencePatternIngest({
    environment: "customer",
    tenantId: "11111111-1111-4111-8111-111111111111",
    learningConsentKnown: false,
    learningDenied: false,
    patternTitle: "support category spike",
    suggestedAction: "review queue",
  });
  assert.equal(denied.ok, false);
  assert.equal(denied.ok === false && denied.reason, "unknown_learning_consent_fail_closed");
});

test("ingest requires tenant_id for enterprise", () => {
  const denied = assertIntelligencePatternIngest({
    environment: "enterprise",
    tenantId: null,
    learningConsentKnown: true,
    learningDenied: false,
    patternTitle: "ops signal",
    suggestedAction: "triage",
  });
  assert.equal(denied.ok, false);
});

test("review cannot promote rejected patterns", () => {
  const denied = assertIntelligenceReviewAction({
    action: "approve_global",
    actorIsPlatformAdmin: true,
    recordsHumanReview: true,
    currentApprovalStatus: "rejected",
  });
  assert.equal(denied.ok, false);
});

test("non-admin review denied", () => {
  const denied = assertIntelligenceReviewAction({
    action: "keep_internal",
    actorIsPlatformAdmin: false,
    recordsHumanReview: true,
  });
  assert.equal(denied.ok, false);
});

test("enforcement inventory distinguishes pending YES from live Core gates", () => {
  const gates = listIntelligencePolicyEnforcementGates();
  assert.ok(gates.some((g) => g.id === "settings_surface" && g.state === "informational_ui_only"));
  assert.ok(gates.some((g) => g.id === "platform_admin_rpc_gate" && g.state === "enforced_in_core"));
  assert.ok(
    gates.some((g) => g.id === "tenant_isolation_on_upsert" && g.state === "pending_staging_yes"),
  );
  assert.ok(!gates.every((g) => g.state === "enforced_in_core"));
});
