import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PRODUCTION_KOMPIS_VIDEO_PROJECT_REF,
  STAGING_KOMPIS_VIDEO_PROJECT_REF,
} from "./staging-lifecycle-runner-guards";
import {
  STAGING_SUPABASE_API_HOST,
  assertApprovedAppOrigin,
  assertDistinctSessionTokens,
  assertStagingStorageUrl,
  createLiveAppRouteTransport,
  createNetworkForbiddenTransport,
  extractProjectRefFromSupabaseHost,
} from "./staging-lifecycle-transport";

test("network-forbidden transport never opens sockets", async () => {
  const http = createNetworkForbiddenTransport();
  await assert.rejects(
    () => http({ method: "GET", path: "/api/platform-kompis-knowledge-video/list" }),
    /dry-run must not perform network I\/O/,
  );
});

test("rejects Production storage host", () => {
  const r = assertStagingStorageUrl(
    `https://${PRODUCTION_KOMPIS_VIDEO_PROJECT_REF}.supabase.co/storage/v1/object/sign/x`,
    STAGING_SUPABASE_API_HOST,
  );
  assert.equal(r.ok, false);
});

test("accepts Staging storage signed path", () => {
  const r = assertStagingStorageUrl(
    `https://${STAGING_SUPABASE_API_HOST}/storage/v1/object/upload/sign/videos/x`,
    STAGING_SUPABASE_API_HOST,
  );
  assert.equal(r.ok, true);
});

test("rejects aipify.tech and Production aliases", () => {
  assert.equal(assertApprovedAppOrigin("https://app.aipify.tech").ok, false);
  assert.equal(assertApprovedAppOrigin("https://app.aipify.ai").ok, false);
  assert.equal(assertApprovedAppOrigin("https://www.aipify.ai").ok, false);
  assert.equal(assertApprovedAppOrigin("https://super.aipify.ai").ok, false);
});

test("rejects unknown origin when allowlist empty", () => {
  assert.equal(assertApprovedAppOrigin("https://staging.example.com").ok, false);
});

test("extracts Staging project ref from host", () => {
  assert.equal(
    extractProjectRefFromSupabaseHost(STAGING_SUPABASE_API_HOST),
    STAGING_KOMPIS_VIDEO_PROJECT_REF,
  );
});

test("duplicate session credentials fail", () => {
  const r = assertDistinctSessionTokens({
    platform_admin: "same-token",
    app_same_tenant: "same-token",
  });
  assert.equal(r.ok, false);
});

test("live transport rejects wrong Staging host binding", () => {
  assert.throws(
    () =>
      createLiveAppRouteTransport({
        appOrigin: "https://staging.example.com",
        stagingSupabaseHost: "wrong.supabase.co",
        approvedAppOrigins: ["https://staging.example.com"],
      }),
    /staging_supabase_host_must_match/,
  );
});

test("live transport refuses unlisted origin", () => {
  assert.throws(
    () =>
      createLiveAppRouteTransport({
        appOrigin: "https://staging.example.com",
        stagingSupabaseHost: STAGING_SUPABASE_API_HOST,
      }),
    /allowlist_empty|not_in_sealed_allowlist/,
  );
});

test("live transport does not forward bearer to storage PUT", async () => {
  const calls: Array<{ url: string; auth: string | null }> = [];
  const http = createLiveAppRouteTransport({
    appOrigin: "https://staging.example.com",
    stagingSupabaseHost: STAGING_SUPABASE_API_HOST,
    approvedAppOrigins: ["https://staging.example.com"],
    fetchImpl: (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      calls.push({ url, auth: headers.get("authorization") });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch,
  });

  const uploadUrl = `https://${STAGING_SUPABASE_API_HOST}/storage/v1/object/upload/sign/videos/x`;
  await http({
    method: "PUT",
    path: uploadUrl,
    token: "must-not-forward",
    rawBody: new Uint8Array([1, 2, 3]),
    contentType: "video/mp4",
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].auth, null);

  await http({
    method: "GET",
    path: "/api/platform-kompis-knowledge-video/list",
    token: "app-bearer",
  });
  assert.equal(calls[1].auth, "Bearer app-bearer");
  assert.match(calls[1].url, /^https:\/\/staging\.example\.com\/api\//);
});

test("live transport blocks Production signed_url in JSON", async () => {
  const http = createLiveAppRouteTransport({
    appOrigin: "https://staging.example.com",
    stagingSupabaseHost: STAGING_SUPABASE_API_HOST,
    approvedAppOrigins: ["https://staging.example.com"],
    fetchImpl: (async () =>
      new Response(
        JSON.stringify({
          ok: true,
          signed_url: `https://${PRODUCTION_KOMPIS_VIDEO_PROJECT_REF}.supabase.co/storage/v1/object/upload/sign/x`,
        }),
        { status: 200 },
      )) as typeof fetch,
  });
  const res = await http({
    method: "POST",
    path: "/api/platform-kompis-knowledge-video/upload-intent",
    token: "t",
    body: {},
  });
  assert.equal(res.status, 502);
  assert.equal(res.json.error, "production_storage_host_forbidden");
});
