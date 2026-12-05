import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V3,
  STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4,
  STAGING_KOMPIS_VIDEO_PROJECT_REF,
} from "./staging-lifecycle-runner-guards";
import {
  STAGING_KOMPIS_VIDEO_V3_FIXTURE_REL,
  assertBackendBindingEvidence,
  assertV4YesToken,
  createEmptyJournal,
  redactSensitiveEvidence,
  resolveVerifiedRunVideoId,
  runStagingKompisVideoLifecycleV3,
  verifyImmutableFixtureSha256,
  type StagingLifecycleHttpClient,
} from "./staging-lifecycle-execution-v3";
import {
  createIsolatedMockLifecycleTransport,
  createNetworkForbiddenTransport,
} from "./staging-lifecycle-transport";
import { listKompisKnowledgeVideoCaptionLocales } from "./targeting-register";
import { KOMPIS_KNOWLEDGE_VIDEO_SIGNED_URL_TTL_SECONDS } from "./storage-contract";

const root = process.cwd();
const fixtureAbs = join(root, STAGING_KOMPIS_VIDEO_V3_FIXTURE_REL);
const fixtureSha = createHash("sha256").update(readFileSync(fixtureAbs)).digest("hex");

test("fixture is decodeable-size and hash stable", () => {
  const bytes = readFileSync(fixtureAbs);
  assert.ok(bytes.byteLength > 1024);
  const check = verifyImmutableFixtureSha256({
    absolutePath: fixtureAbs,
    expectedSha256: fixtureSha,
  });
  assert.equal(check.ok, true);
});

test("hash mismatch fails closed without regenerate", () => {
  const check = verifyImmutableFixtureSha256({
    absolutePath: fixtureAbs,
    expectedSha256: "0".repeat(64),
  });
  assert.equal(check.ok, false);
});

test("V1/V2/V3 YES tokens revoked; V4 accepted", () => {
  assert.equal(
    assertV4YesToken("YES_PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_AUEDUGIH").ok,
    false,
  );
  assert.equal(
    assertV4YesToken("YES_PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_V2_AUEDUGIH").ok,
    false,
  );
  assert.equal(assertV4YesToken(STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V3).ok, false);
  assert.equal(assertV4YesToken(STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4).ok, true);
});

test("caption locales include es from central register", () => {
  assert.ok(listKompisKnowledgeVideoCaptionLocales().includes("es"));
});

test("backend binding requires authorized evidence", () => {
  const denied = assertBackendBindingEvidence(
    {
      observedProjectRef: STAGING_KOMPIS_VIDEO_PROJECT_REF,
      observedOrigin: "https://staging.example.com",
      authorizedReadConfirmed: false,
    },
    "https://staging.example.com",
  );
  assert.equal(denied.ok, false);
});

test("redacts bearer and jwt", () => {
  const out = redactSensitiveEvidence("Authorization Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.aaa.bbb");
  assert.ok(!out.includes("eyJ"));
});

function mockHttp(): StagingLifecycleHttpClient {
  const videoId = "11111111-1111-4111-8111-111111111111";
  const storagePath = `videos/${videoId}/v1/synth-v3.mp4`;
  let archived = false;
  return async ({ method, path, token, body }) => {
    if (path.startsWith("http") || path === "/mock-signed-upload") {
      return { status: 200, json: { ok: true }, bodyBytes: readFileSync(fixtureAbs) };
    }
    if (path.includes("/list") && !token) {
      return { status: 401, json: { ok: false, error: "unauthorized" } };
    }
    if (path.includes("/upload-intent") && method === "POST") {
      return {
        status: 200,
        json: {
          ok: true,
          video_id: videoId,
          storage_path: storagePath,
          signed_url: "/mock-signed-upload",
          token: "upload-token",
          ttl_seconds: KOMPIS_KNOWLEDGE_VIDEO_SIGNED_URL_TTL_SECONDS,
        },
      };
    }
    if (path.includes("/actions") && method === "POST") {
      const action = String(body?.action ?? "");
      if (action === "archive") archived = true;
      const title =
        typeof body?.title === "string" && body.title
          ? String(body.title)
          : "SYNTH_KV_STAGING_LIFECYCLE_testv3 draft";
      const id = typeof body?.id === "string" && body.id ? String(body.id) : videoId;
      return {
        status: 200,
        json: {
          ok: true,
          persistenceEnabled: true,
          items: [{ id, title }],
        },
      };
    }
    if (path.includes("workspace=merchant")) {
      return { status: 403, json: { ok: false, error: "merchant_excluded" } };
    }
    if (path.includes("/authorized")) {
      return {
        status: 200,
        json: {
          ok: true,
          recommendations: archived
            ? []
            : [{ videoId, title: "SYNTH_KV_STAGING_LIFECYCLE_test draft" }],
        },
      };
    }
    if (path.includes("/signed-playback")) {
      if (!token) {
        return { status: 401, json: { ok: false, error: "unauthorized" } };
      }
      if (String(body?.workspace ?? "").includes("merchant")) {
        return { status: 403, json: { ok: false, authorized: false, error: "workspace_not_allowed" } };
      }
      return {
        status: 200,
        json: {
          ok: true,
          authorized: true,
          signedUrl: "/mock-signed-upload",
          expiresIn: 120,
          mintPendingStorageYes: false,
        },
      };
    }
    return { status: 404, json: { ok: false, error: "not_found" } };
  };
}

test("dry-run mock lifecycle completes without network writes", async () => {
  const journal = await runStagingKompisVideoLifecycleV3({
    mode: "dry_run",
    runId: "testv3",
    projectRef: STAGING_KOMPIS_VIDEO_PROJECT_REF,
    yesToken: null,
    appOrigin: "https://staging.example.com",
    sessionsPresent: {
      platform_admin: true,
      app_same_tenant: true,
      growth_partner_own_scope: true,
      merchant: true,
      unrelated_tenant: true,
      signed_out: true,
    },
    backendEvidence: null,
    fixtureAbsolutePath: fixtureAbs,
    expectedFixtureSha256: fixtureSha,
    http: mockHttp(),
  });
  assert.ok(journal.marker.startsWith("SYNTH_KV_STAGING_LIFECYCLE_"));
  const byId = Object.fromEntries(journal.steps.map((s) => [s.id, s.status]));
  assert.equal(byId.FIXTURE_SHA256, "PASS");
  assert.equal(byId.LOCALES_REGISTER, "PASS");
  assert.equal(byId.SIGNED_OUT_LIST, "PASS");
  assert.equal(byId.UPLOAD_INTENT, "PASS");
  assert.equal(byId.STORAGE_UPLOAD, "PASS");
  assert.equal(byId.CREATE_DRAFT, "PASS");
  assert.equal(byId.PUBLISH_INTERNAL, "PASS");
  assert.equal(byId.MERCHANT_DENIED, "PASS");
  assert.equal(byId.SIGNED_PLAYBACK, "PASS");
  assert.equal(byId.PLAYBACK_BYTES, "PASS");
  assert.equal(byId.ARCHIVE, "PASS");
  assert.equal(byId.POST_ARCHIVE_DENY, "PASS");
  assert.equal(byId.YES_TOKEN_V4, "BLOCKED");
});

test("live mode stops without YES", async () => {
  const journal = await runStagingKompisVideoLifecycleV3({
    mode: "live",
    runId: "liveblock",
    projectRef: STAGING_KOMPIS_VIDEO_PROJECT_REF,
    yesToken: null,
    executeFlag: true,
    appOrigin: "https://staging.example.com",
    sessionsPresent: {
      platform_admin: true,
      app_same_tenant: true,
      growth_partner_own_scope: true,
      merchant: true,
      unrelated_tenant: true,
    },
    backendEvidence: {
      observedProjectRef: STAGING_KOMPIS_VIDEO_PROJECT_REF,
      observedOrigin: "https://staging.example.com",
      authorizedReadConfirmed: true,
    },
    fixtureAbsolutePath: fixtureAbs,
    expectedFixtureSha256: fixtureSha,
    http: mockHttp(),
  });
  assert.ok(journal.steps.some((s) => s.id === "YES_TOKEN_V4" && s.status === "BLOCKED"));
  assert.ok(!journal.steps.some((s) => s.id === "STORAGE_UPLOAD"));
});

test("live mode stops without EXECUTE flag even with V4 YES", async () => {
  const journal = await runStagingKompisVideoLifecycleV3({
    mode: "live",
    runId: "noexec",
    projectRef: STAGING_KOMPIS_VIDEO_PROJECT_REF,
    yesToken: STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4,
    executeFlag: false,
    appOrigin: "https://staging.example.com",
    sessionsPresent: {
      platform_admin: true,
      app_same_tenant: true,
      growth_partner_own_scope: true,
      merchant: true,
      unrelated_tenant: true,
    },
    backendEvidence: {
      observedProjectRef: STAGING_KOMPIS_VIDEO_PROJECT_REF,
      observedOrigin: "https://staging.example.com",
      authorizedReadConfirmed: true,
    },
    fixtureAbsolutePath: fixtureAbs,
    expectedFixtureSha256: fixtureSha,
    http: mockHttp(),
  });
  assert.ok(journal.steps.some((s) => s.id === "EXECUTE_FLAG" && s.status === "BLOCKED"));
  assert.ok(!journal.steps.some((s) => s.id === "UPLOAD_INTENT"));
});

test("network-forbidden transport throws before writes", async () => {
  await assert.rejects(
    () =>
      runStagingKompisVideoLifecycleV3({
        mode: "dry_run",
        runId: "noforbidden",
        projectRef: STAGING_KOMPIS_VIDEO_PROJECT_REF,
        yesToken: null,
        appOrigin: "https://staging.example.com",
        sessionsPresent: {},
        backendEvidence: null,
        fixtureAbsolutePath: fixtureAbs,
        expectedFixtureSha256: fixtureSha,
        http: createNetworkForbiddenTransport(),
      }),
    /dry-run must not perform network I\/O/,
  );
});

test("isolated mock transport completes via shared adapter", async () => {
  const journal = await runStagingKompisVideoLifecycleV3({
    mode: "dry_run",
    runId: "iso",
    projectRef: STAGING_KOMPIS_VIDEO_PROJECT_REF,
    yesToken: null,
    appOrigin: "https://staging.example.com",
    sessionsPresent: {},
    backendEvidence: null,
    fixtureAbsolutePath: fixtureAbs,
    expectedFixtureSha256: fixtureSha,
    http: createIsolatedMockLifecycleTransport(readFileSync(fixtureAbs)),
  });
  assert.equal(
    Object.fromEntries(journal.steps.map((s) => [s.id, s.status])).CREATE_DRAFT,
    "PASS",
  );
});

test("resolveVerifiedRunVideoId rejects unrelated first item", () => {
  const intent = "11111111-1111-4111-8111-111111111111";
  const bad = resolveVerifiedRunVideoId({
    createResponse: {
      status: 200,
      json: {
        ok: true,
        items: [{ id: "99999999-9999-4999-8999-999999999999", title: "SYNTH_KV_STAGING_LIFECYCLE_x draft" }],
      },
    },
    intentVideoId: intent,
    marker: "SYNTH_KV_STAGING_LIFECYCLE_x",
  });
  assert.equal(bad.ok, false);
  const good = resolveVerifiedRunVideoId({
    createResponse: {
      status: 200,
      json: {
        ok: true,
        items: [{ id: intent, title: "SYNTH_KV_STAGING_LIFECYCLE_x draft" }],
      },
    },
    intentVideoId: intent,
    marker: "SYNTH_KV_STAGING_LIFECYCLE_x",
  });
  assert.equal(good.ok, true);
});

test("createEmptyJournal tracks unique run marker", () => {
  const j = createEmptyJournal("abc");
  assert.match(j.marker, /^SYNTH_KV_STAGING_LIFECYCLE_abc$/);
});
