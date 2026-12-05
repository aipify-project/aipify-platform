import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PRODUCTION_KOMPIS_VIDEO_PROJECT_REF,
  STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V3,
  STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4,
  STAGING_KOMPIS_VIDEO_PROJECT_REF,
  assertStagingKompisVideoProjectRef,
  assertStagingKompisVideoYesToken,
  buildStagingLifecycleMarker,
  preflightStagingKompisVideoLifecycleRunner,
  stagingKompisVideoHistoricalRunnerForbidden,
} from "./staging-lifecycle-runner-guards";

const baseOk = {
  projectRef: STAGING_KOMPIS_VIDEO_PROJECT_REF,
  yesToken: STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4,
  appOrigin: "https://staging.example.com",
  sessions: {
    platform_admin: true,
    app_same_tenant: true,
    growth_partner_own_scope: true,
    merchant: true,
    unrelated_tenant: true,
    signed_out: true,
  },
  source: "upload_mp4" as const,
  cleanupMode: "archive_only" as const,
  signedUrlTtlSeconds: 120,
  locales: ["en", "no", "sv", "da", "pl", "uk", "es"],
  usesLocalHttpMirror: false,
  createsAuthUsers: false,
  grantsSuperAdminViaSql: false,
  forcesPersistenceEnv: false,
  usesServiceRoleAsUserAuth: false,
};

test("Production project ref fails closed", () => {
  const result = assertStagingKompisVideoProjectRef(PRODUCTION_KOMPIS_VIDEO_PROJECT_REF);
  assert.equal(result.ok, false);
});

test("prior V1/V2/V3 YES tokens are rejected", () => {
  const v1 = assertStagingKompisVideoYesToken(
    "YES_PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_AUEDUGIH",
  );
  const v2 = assertStagingKompisVideoYesToken(
    "YES_PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_V2_AUEDUGIH",
  );
  const v3 = assertStagingKompisVideoYesToken(STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V3);
  assert.equal(v1.ok, false);
  assert.equal(v2.ok, false);
  assert.equal(v3.ok, false);
  assert.equal(v1.ok === false && v1.reason, "prior_yes_token_revoked_use_v4_token");
  assert.equal(v3.ok === false && v3.reason, "v3_yes_token_hold_use_v4_executable_token");
  assert.equal(assertStagingKompisVideoYesToken(STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4).ok, true);
});

test("v4 YES + Staging sessions preflight PASS", () => {
  const result = preflightStagingKompisVideoLifecycleRunner(baseOk);
  assert.equal(result.ok, true);
});

test("missing APP session BLOCKED", () => {
  const result = preflightStagingKompisVideoLifecycleRunner({
    ...baseOk,
    sessions: { ...baseOk.sessions, app_same_tenant: false },
  });
  assert.equal(result.ok, false);
  assert.equal(result.ok === false && result.status, "BLOCKED");
});

test("YouTube source FAIL", () => {
  const result = preflightStagingKompisVideoLifecycleRunner({
    ...baseOk,
    source: "youtube_id",
  });
  assert.equal(result.ok, false);
});

test("local HTTP mirror FAIL", () => {
  const result = preflightStagingKompisVideoLifecycleRunner({
    ...baseOk,
    usesLocalHttpMirror: true,
  });
  assert.equal(result.ok, false);
});

test("delete cleanup FAIL", () => {
  const result = preflightStagingKompisVideoLifecycleRunner({
    ...baseOk,
    cleanupMode: "delete",
  });
  assert.equal(result.ok, false);
});

test("TTL above 120 FAIL", () => {
  const result = preflightStagingKompisVideoLifecycleRunner({
    ...baseOk,
    signedUrlTtlSeconds: 121,
  });
  assert.equal(result.ok, false);
});

test("marker uses unique prefix", () => {
  assert.match(buildStagingLifecycleMarker("abc-123"), /^SYNTH_KV_STAGING_LIFECYCLE_/);
});

test("historical runner is forbidden", () => {
  const result = stagingKompisVideoHistoricalRunnerForbidden();
  assert.equal(result.ok, false);
});
