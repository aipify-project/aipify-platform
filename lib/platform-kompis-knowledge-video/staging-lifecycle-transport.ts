/**
 * HTTP transports for Staging Kompis video lifecycle.
 * Dry-run transport never performs network I/O.
 * Live transport uses real APP HTTPS routes only; never forwards bearer to storage hosts.
 */

import {
  PRODUCTION_KOMPIS_VIDEO_PROJECT_REF,
  STAGING_KOMPIS_VIDEO_PROJECT_REF,
} from "./staging-lifecycle-runner-guards";
import {
  STAGING_KOMPIS_VIDEO_APPROVED_APP_ORIGINS,
  assertStrictStagingAppOrigin,
} from "./staging-lifecycle-live-gates";

export const STAGING_SUPABASE_API_HOST = `${STAGING_KOMPIS_VIDEO_PROJECT_REF}.supabase.co` as const;
export const PRODUCTION_SUPABASE_API_HOST = `${PRODUCTION_KOMPIS_VIDEO_PROJECT_REF}.supabase.co` as const;

export type StagingLifecycleHttpResponse = {
  status: number;
  json: Record<string, unknown>;
  headers?: Record<string, string>;
  bodyBytes?: Uint8Array;
};

export type StagingLifecycleHttpClient = (input: {
  method: string;
  path: string;
  token?: string | null;
  body?: Record<string, unknown> | null;
  rawBody?: Uint8Array | null;
  contentType?: string;
}) => Promise<StagingLifecycleHttpResponse>;

export type LiveTransportConfig = {
  appOrigin: string;
  /** Allowed Staging Supabase API host for signed upload/playback URLs. */
  stagingSupabaseHost: string;
  fetchImpl?: typeof fetch;
  /** Must be the sealed Staging allowlist (default empty → live construction fails closed). */
  approvedAppOrigins?: readonly string[];
};

export function assertApprovedAppOrigin(
  origin: string,
  approvedOrigins: readonly string[] = STAGING_KOMPIS_VIDEO_APPROVED_APP_ORIGINS,
): { ok: true } | { ok: false; reason: string } {
  const r = assertStrictStagingAppOrigin(origin, approvedOrigins);
  if (!r.ok) return { ok: false, reason: r.reason };
  return { ok: true };
}

export function assertStagingStorageUrl(urlString: string, stagingHost: string): { ok: true; host: string } | { ok: false; reason: string } {
  let u: URL;
  try {
    u = new URL(urlString);
  } catch {
    return { ok: false, reason: "invalid_storage_url" };
  }
  if (u.protocol !== "https:") return { ok: false, reason: "storage_https_required" };
  if (u.hostname === PRODUCTION_SUPABASE_API_HOST || u.hostname.includes(PRODUCTION_KOMPIS_VIDEO_PROJECT_REF)) {
    return { ok: false, reason: "production_storage_host_forbidden" };
  }
  if (u.hostname !== stagingHost) {
    return { ok: false, reason: `storage_host_mismatch_expected_${stagingHost}` };
  }
  // Signed upload/download paths under Supabase storage API
  if (!u.pathname.includes("/storage/v1/")) {
    return { ok: false, reason: "storage_path_must_be_supabase_storage_v1" };
  }
  return { ok: true, host: u.hostname };
}

export function extractProjectRefFromSupabaseHost(host: string): string | null {
  const m = /^([a-z0-9]+)\.supabase\.co$/i.exec(host);
  return m ? m[1].toLowerCase() : null;
}

/**
 * Dry-run / test transport: never opens sockets.
 * Optional delegate is for isolated unit tests only and must not be used for live network.
 */
export function createNetworkForbiddenTransport(
  label = "dry_run_network_forbidden",
): StagingLifecycleHttpClient {
  return async () => {
    throw new Error(`${label}: dry-run must not perform network I/O`);
  };
}

export function createIsolatedMockLifecycleTransport(fixtureBytes: Uint8Array): StagingLifecycleHttpClient {
  const videoId = "22222222-2222-4222-8222-222222222222";
  const storagePath = `videos/${videoId}/v1/synth-v3.mp4`;
  let archived = false;
  return async ({ method, path, token, body }) => {
    if (path.startsWith("https://") || path === "/mock-signed-upload") {
      return { status: 200, json: { ok: true }, bodyBytes: fixtureBytes };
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
          signed_url: `https://${STAGING_SUPABASE_API_HOST}/storage/v1/object/upload/sign/${storagePath}`,
          token: "upload-token",
          ttl_seconds: 120,
          bucket: "kompis-knowledge-videos",
        },
      };
    }
    if (path.includes("/actions") && method === "POST") {
      if (String(body?.action) === "archive") archived = true;
      const id =
        typeof body?.id === "string" && body.id
          ? String(body.id)
          : typeof body?.action === "string" && body.action === "create_draft"
            ? videoId
            : videoId;
      const title =
        typeof body?.title === "string" && body.title
          ? String(body.title)
          : `SYNTH_KV_STAGING_LIFECYCLE_mock ${String(body?.action ?? "")}`;
      return {
        status: 200,
        json: {
          ok: true,
          persistenceEnabled: true,
          items: [{ id, title }],
        },
      };
    }
    if (path.includes("workspace=merchant") || path.includes("merchant_sales_partner")) {
      return { status: 403, json: { ok: false, error: "workspace_not_allowed", recommendations: [] } };
    }
    if (path.includes("/authorized")) {
      return {
        status: 200,
        json: {
          ok: true,
          recommendations: archived
            ? []
            : [{ videoId, title: "SYNTH_KV_STAGING_LIFECYCLE_mock draft" }],
        },
      };
    }
    if (path.includes("/signed-playback")) {
      if (!token) {
        return { status: 401, json: { ok: false, error: "unauthorized" } };
      }
      if (String(body?.workspace ?? "").includes("merchant")) {
        return { status: 403, json: { ok: false, error: "workspace_not_allowed", authorized: false } };
      }
      return {
        status: 200,
        json: {
          ok: true,
          authorized: true,
          signedUrl: `https://${STAGING_SUPABASE_API_HOST}/storage/v1/object/sign/${storagePath}`,
          expiresIn: 120,
          mintPendingStorageYes: false,
        },
      };
    }
    return { status: 404, json: { ok: false, error: "not_found" } };
  };
}

async function readJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { raw: text.slice(0, 200) };
  }
}

/**
 * Live APP-route transport. Construct only after YES + EXECUTE + binding gates.
 */
export function createLiveAppRouteTransport(config: LiveTransportConfig): StagingLifecycleHttpClient {
  const originCheck = assertApprovedAppOrigin(
    config.appOrigin,
    config.approvedAppOrigins ?? STAGING_KOMPIS_VIDEO_APPROVED_APP_ORIGINS,
  );
  if (!originCheck.ok) {
    throw new Error(originCheck.reason);
  }
  if (config.stagingSupabaseHost !== STAGING_SUPABASE_API_HOST) {
    throw new Error("staging_supabase_host_must_match_auedugih_project");
  }
  const fetchImpl = config.fetchImpl ?? fetch;

  return async ({ method, path, token, body, rawBody, contentType }) => {
    const isAbsolute = /^https?:\/\//i.test(path);
    if (isAbsolute) {
      const allowed = assertStagingStorageUrl(path, config.stagingSupabaseHost);
      if (!allowed.ok) {
        return { status: 499, json: { ok: false, error: allowed.reason } };
      }
      // Never forward APP bearer to storage.
      const res = await fetchImpl(path, {
        method,
        headers: contentType ? { "content-type": contentType } : undefined,
        body: rawBody ? Buffer.from(rawBody) : undefined,
        redirect: "manual",
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location") || "";
        return { status: res.status, json: { ok: false, error: "unexpected_redirect", location: loc } };
      }
      const bytes = new Uint8Array(await res.arrayBuffer());
      return {
        status: res.status,
        json: { ok: res.ok },
        bodyBytes: bytes,
        headers: Object.fromEntries(res.headers.entries()),
      };
    }

    if (!path.startsWith("/api/platform-kompis-knowledge-video/")) {
      return { status: 400, json: { ok: false, error: "path_not_in_knowledge_video_api" } };
    }

    const url = `${config.appOrigin}${path}`;
    const headers: Record<string, string> = {};
    if (token) headers.authorization = `Bearer ${token}`;
    if (body) headers["content-type"] = "application/json";

    const res = await fetchImpl(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      redirect: "manual",
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location") || "";
      let locHost = "";
      try {
        locHost = new URL(loc, config.appOrigin).hostname;
      } catch {
        locHost = loc;
      }
      if (locHost && locHost !== new URL(config.appOrigin).hostname) {
        return {
          status: res.status,
          json: { ok: false, error: "redirect_to_other_origin", location: "[REDACTED]" },
        };
      }
    }

    const json = await readJsonSafe(res);
    // Validate any signed_url in JSON before caller uses it
    if (typeof json.signed_url === "string") {
      const allowed = assertStagingStorageUrl(json.signed_url, config.stagingSupabaseHost);
      if (!allowed.ok) {
        return { status: 502, json: { ok: false, error: allowed.reason } };
      }
    }
    if (typeof json.signedUrl === "string") {
      const allowed = assertStagingStorageUrl(json.signedUrl, config.stagingSupabaseHost);
      if (!allowed.ok) {
        return { status: 502, json: { ok: false, error: allowed.reason } };
      }
    }

    return {
      status: res.status,
      json,
      headers: Object.fromEntries(res.headers.entries()),
    } satisfies StagingLifecycleHttpResponse;
  };
}

export { assertDistinctSessionTokens } from "./staging-lifecycle-live-gates";
