import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FORBIDDEN_KOMPIS_VIDEO_APP_ORIGINS,
  STAGING_KOMPIS_VIDEO_APPROVED_APP_ORIGINS,
  assertLiveExecutionGates,
  assertStrictStagingAppOrigin,
} from "./staging-lifecycle-live-gates";
import { STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4 } from "./staging-lifecycle-runner-guards";

test("sealed Staging APP origin allowlist is empty until owner seals host", () => {
  assert.equal(STAGING_KOMPIS_VIDEO_APPROVED_APP_ORIGINS.length, 0);
});

test("rejects Production aliases and .tech", () => {
  for (const origin of FORBIDDEN_KOMPIS_VIDEO_APP_ORIGINS) {
    const r = assertStrictStagingAppOrigin(origin, [origin]);
    assert.equal(r.ok, false);
  }
  assert.equal(assertStrictStagingAppOrigin("https://app.aipify.tech").ok, false);
});

test("unknown origin rejected when not in allowlist", () => {
  const r = assertStrictStagingAppOrigin("https://staging.example.com", [
    "https://other.example.com",
  ]);
  assert.equal(r.ok, false);
});

test("empty allowlist blocks even otherwise valid https origin", () => {
  const r = assertStrictStagingAppOrigin("https://staging.example.com", []);
  assert.equal(r.ok, false);
  assert.equal(
    r.ok === false && r.reason,
    "staging_app_origin_allowlist_empty_owner_must_seal_verified_origin",
  );
});

test("direct live gates refuse without YES/EXECUTE", () => {
  const r = assertLiveExecutionGates({
    yesToken: null,
    executeRaw: "1",
    appOrigin: "https://staging.example.com",
    observedProjectRef: "auedugihkduoaikfusqe",
    observedOrigin: "https://staging.example.com",
    bindingAuthorizedReadRaw: "1",
    bindingEvidenceSource: "manual_operator_read",
    sessionTokens: {},
  });
  assert.equal(r.ok, false);
});

test("direct live gates refuse hardcoded-style sessions without env tokens", () => {
  const r = assertLiveExecutionGates({
    yesToken: STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4,
    executeRaw: "1",
    appOrigin: "https://staging.example.com",
    observedProjectRef: "auedugihkduoaikfusqe",
    observedOrigin: "https://staging.example.com",
    bindingAuthorizedReadRaw: "1",
    bindingEvidenceSource: "manual_operator_read",
    sessionTokens: {
      platform_admin: "a",
      app_same_tenant: "b",
      growth_partner_own_scope: "c",
      merchant: "d",
      unrelated_tenant: "e",
    },
  });
  // Allowlist empty → blocked before sessions succeed
  assert.equal(r.ok, false);
  assert.match(String(r.ok === false && r.reason), /allowlist_empty|origin/);
});

test("binding flag without evidence source is insufficient", () => {
  const r = assertLiveExecutionGates({
    yesToken: STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4,
    executeRaw: "1",
    appOrigin: "https://staging.example.com",
    observedProjectRef: "auedugihkduoaikfusqe",
    observedOrigin: "https://staging.example.com",
    bindingAuthorizedReadRaw: "1",
    bindingEvidenceSource: "",
    sessionTokens: {
      platform_admin: "a",
      app_same_tenant: "b",
      growth_partner_own_scope: "c",
      merchant: "d",
      unrelated_tenant: "e",
    },
  });
  assert.equal(r.ok, false);
});
