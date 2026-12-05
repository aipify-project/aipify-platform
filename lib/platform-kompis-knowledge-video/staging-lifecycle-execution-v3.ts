/**
 * Staging lifecycle execution planner/orchestrator v3 — dry-run by default.
 * Shared guards from staging-lifecycle-runner-guards.ts (single implementation).
 * No Staging writes unless exact V3 YES + EXECUTE + sessions + backend evidence.
 */

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  KOMPIS_KNOWLEDGE_VIDEO_SIGNED_URL_TTL_SECONDS,
  KOMPIS_KNOWLEDGE_VIDEO_STORAGE_BUCKET,
} from "./storage-contract";
import { listKompisKnowledgeVideoCaptionLocales } from "./targeting-register";
import {
  PRODUCTION_KOMPIS_VIDEO_PROJECT_REF,
  STAGING_KOMPIS_VIDEO_PROJECT_REF,
  STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V3,
  STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4,
  assertStagingKompisVideoProjectRef,
  assertStagingKompisVideoSessions,
  assertStagingKompisVideoYesToken,
  buildStagingLifecycleMarker,
  stagingKompisVideoHistoricalRunnerForbidden,
  type StagingKompisVideoPreflightResult,
  type StagingKompisVideoSessionRole,
} from "./staging-lifecycle-runner-guards";
import { assertDistinctSessionTokens } from "./staging-lifecycle-live-gates";
import {
  assertStagingStorageUrl,
  extractProjectRefFromSupabaseHost,
  STAGING_SUPABASE_API_HOST,
} from "./staging-lifecycle-transport";

export { STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V3, STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4 };

export const STAGING_KOMPIS_VIDEO_V3_FIXTURE_REL =
  "fixtures/staging/kompis-knowledge-video-synth-v3.mp4" as const;

/** Sealed after fixture generation — update only with reseal. */
export const STAGING_KOMPIS_VIDEO_V3_FIXTURE_SHA256_EXPECTED_PLACEHOLDER =
  "SEAL_AFTER_FIXTURE_GENERATION" as const;

export type StagingBackendBindingEvidence = {
  /** Read-only Supabase project ref observed from authorized runtime (not self-declared alone). */
  observedProjectRef: string;
  /** Origin that served binding evidence (must match approved Staging APP origin). */
  observedOrigin: string;
  /** True when evidence came from authorized read (e.g. health/session), not guesswork. */
  authorizedReadConfirmed: boolean;
};

export type StagingLifecycleSessionTokens = Partial<
  Record<Exclude<StagingKompisVideoSessionRole, "signed_out">, string>
>;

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

export type StagingLifecycleJournal = {
  runId: string;
  marker: string;
  videoIds: string[];
  storagePaths: string[];
  steps: Array<{ id: string; status: "PASS" | "FAIL" | "BLOCKED" | "NOT_RUN"; detail: string }>;
};

/** Active executable YES gate (V4). V1–V3 rejected. */
export function assertV3YesToken(
  token: string | null | undefined,
): StagingKompisVideoPreflightResult {
  return assertStagingKompisVideoYesToken(token);
}

export function assertV4YesToken(
  token: string | null | undefined,
): StagingKompisVideoPreflightResult {
  return assertStagingKompisVideoYesToken(token);
}

/**
 * Bind create_draft response to this run's upload-intent ID + marker.
 * Never archive the first arbitrary UUID in items.
 */
export function resolveVerifiedRunVideoId(input: {
  createResponse: StagingLifecycleHttpResponse;
  intentVideoId: string;
  marker: string;
}): { ok: true; id: string } | { ok: false; reason: string } {
  const intent = input.intentVideoId.trim();
  if (!/^[0-9a-f-]{36}$/i.test(intent)) {
    return { ok: false, reason: "intent_video_id_invalid" };
  }
  const items = Array.isArray(input.createResponse.json.items)
    ? input.createResponse.json.items
    : [];
  if (items.length === 0) {
    return { ok: false, reason: "create_response_missing_items_cannot_guess_id" };
  }
  const matches: string[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const id = String((item as { id?: unknown }).id ?? "").trim();
    if (id.toLowerCase() !== intent.toLowerCase()) continue;
    const title = String((item as { title?: unknown }).title ?? "");
    if (title && input.marker && !title.includes(input.marker)) {
      return { ok: false, reason: "matching_id_title_missing_run_marker" };
    }
    matches.push(id);
  }
  if (matches.length === 1) return { ok: true, id: intent };
  if (matches.length === 0) {
    return { ok: false, reason: "create_response_items_do_not_include_intent_video_id" };
  }
  return { ok: false, reason: "ambiguous_matching_draft_ids" };
}

export function verifyImmutableFixtureSha256(input: {
  absolutePath: string;
  expectedSha256: string;
}): StagingKompisVideoPreflightResult {
  if (!input.expectedSha256 || !/^[a-f0-9]{64}$/i.test(input.expectedSha256)) {
    return { ok: false, status: "FAIL", reason: "expected_fixture_sha256_missing_or_invalid" };
  }
  let bytes: Buffer;
  try {
    bytes = readFileSync(input.absolutePath);
  } catch {
    return { ok: false, status: "FAIL", reason: "fixture_file_missing_do_not_regenerate_silently" };
  }
  if (bytes.byteLength < 1024) {
    return {
      ok: false,
      status: "FAIL",
      reason: "fixture_too_small_not_decodeable_playback_evidence",
    };
  }
  const actual = createHash("sha256").update(bytes).digest("hex");
  if (actual.toLowerCase() !== input.expectedSha256.toLowerCase()) {
    return {
      ok: false,
      status: "FAIL",
      reason: `fixture_sha256_mismatch_actual_${actual}`,
    };
  }
  return { ok: true };
}

export function assertBackendBindingPreflight(
  evidence: StagingBackendBindingEvidence,
  approvedOrigin: string,
): StagingKompisVideoPreflightResult {
  if (evidence.observedProjectRef === PRODUCTION_KOMPIS_VIDEO_PROJECT_REF) {
    return { ok: false, status: "FAIL", reason: "production_project_ref_observed" };
  }
  const refCheck = assertStagingKompisVideoProjectRef(evidence.observedProjectRef);
  if (!refCheck.ok) return refCheck;
  if (evidence.observedOrigin !== approvedOrigin) {
    return {
      ok: false,
      status: "FAIL",
      reason: "observed_origin_mismatch_or_redirect_to_other_env",
    };
  }
  if (/aipify\.tech/i.test(evidence.observedOrigin)) {
    return { ok: false, status: "FAIL", reason: "aipify_tech_forbidden" };
  }
  return { ok: true };
}

export function assertBackendBindingEvidence(
  evidence: StagingBackendBindingEvidence,
  approvedOrigin: string,
): StagingKompisVideoPreflightResult {
  if (!evidence.authorizedReadConfirmed) {
    return {
      ok: false,
      status: "BLOCKED",
      reason: "backend_binding_requires_authorized_readonly_evidence",
    };
  }
  return assertBackendBindingPreflight(evidence, approvedOrigin);
}

export function redactSensitiveEvidence(value: string): string {
  return value
    .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, "Bearer [REDACTED]")
    .replace(/https?:\/\/[^\s"]+token=[^\s"&]+/gi, "[REDACTED_SIGNED_URL]")
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[REDACTED_JWT]");
}

export function createEmptyJournal(runId: string): StagingLifecycleJournal {
  return {
    runId,
    marker: buildStagingLifecycleMarker(runId),
    videoIds: [],
    storagePaths: [],
    steps: [],
  };
}

function step(
  journal: StagingLifecycleJournal,
  id: string,
  status: StagingLifecycleJournal["steps"][number]["status"],
  detail: string,
) {
  journal.steps.push({ id, status, detail: redactSensitiveEvidence(detail) });
}

function requireOkPayload(res: StagingLifecycleHttpResponse, expectOk = true): boolean {
  if (res.status < 200 || res.status >= 300) return false;
  if (expectOk && res.json.ok !== true) return false;
  return true;
}

/**
 * Dry-run / injectable lifecycle. Pass a mock client for unit tests.
 * Live client must hit real APP HTTPS routes only after V4 YES + EXECUTE.
 */
export async function runStagingKompisVideoLifecycleV3(input: {
  mode: "dry_run" | "live";
  runId: string;
  projectRef: string;
  yesToken: string | null;
  /** Live execution boundary — must be true with exact YES for Staging writes. */
  executeFlag?: boolean;
  appOrigin: string;
  sessionsPresent: Partial<Record<StagingKompisVideoSessionRole, boolean>>;
  sessionTokens?: StagingLifecycleSessionTokens;
  backendEvidence: StagingBackendBindingEvidence | null;
  fixtureAbsolutePath: string;
  expectedFixtureSha256: string;
  http: StagingLifecycleHttpClient;
  /** Persist redacted journal before mutations and after responses (no secrets). */
  persistJournal?: (journal: StagingLifecycleJournal) => void | Promise<void>;
  /** Distinct unauthorized actor for negative allow — not "unrelated APP that may still see global APP video". */
  unauthorizedActorRole?: "merchant" | "signed_out" | "unrelated_tenant_scoped";
}): Promise<StagingLifecycleJournal> {
  const journal = createEmptyJournal(input.runId);
  const persist = async () => {
    if (input.persistJournal) await input.persistJournal(journal);
  };

  const historical = stagingKompisVideoHistoricalRunnerForbidden();
  if (!historical.ok) {
    step(journal, "HISTORICAL_RUNNER", "PASS", "not_invoked");
  }

  const fixture = verifyImmutableFixtureSha256({
    absolutePath: input.fixtureAbsolutePath,
    expectedSha256: input.expectedFixtureSha256,
  });
  if (!fixture.ok) {
    step(journal, "FIXTURE_SHA256", fixture.status, fixture.reason);
    await persist();
    return journal;
  }
  step(journal, "FIXTURE_SHA256", "PASS", input.expectedFixtureSha256);

  const locales = [...listKompisKnowledgeVideoCaptionLocales()];
  for (const required of ["en", "no", "sv", "da", "pl", "uk", "es"] as const) {
    if (!locales.includes(required)) {
      step(journal, "LOCALES_REGISTER", "FAIL", `missing_${required}`);
      await persist();
      return journal;
    }
  }
  step(journal, "LOCALES_REGISTER", "PASS", locales.join(","));

  const yesV4 = assertV4YesToken(input.yesToken);
  if (!yesV4.ok) {
    step(journal, "YES_TOKEN_V4", yesV4.status, yesV4.reason);
    if (input.mode === "live") {
      await persist();
      return journal;
    }
  } else {
    step(journal, "YES_TOKEN_V4", "PASS", "v4_token");
  }

  if (input.projectRef !== STAGING_KOMPIS_VIDEO_PROJECT_REF) {
    step(journal, "PROJECT_REF", "FAIL", "not_staging");
    await persist();
    return journal;
  }
  step(journal, "PROJECT_REF", "PASS", STAGING_KOMPIS_VIDEO_PROJECT_REF);

  if (input.mode === "live") {
    if (input.executeFlag !== true) {
      step(journal, "EXECUTE_FLAG", "BLOCKED", "PLATFORM_KOMPIS_VIDEO_STAGING_EXECUTE_required");
      await persist();
      return journal;
    }
    step(journal, "EXECUTE_FLAG", "PASS", "execute=1");

    const sessions = assertStagingKompisVideoSessions(input.sessionsPresent);
    if (!sessions.ok) {
      step(journal, "SESSIONS", sessions.status, sessions.reason);
      await persist();
      return journal;
    }
    const distinct = assertDistinctSessionTokens({
      platform_admin: input.sessionTokens?.platform_admin,
      app_same_tenant: input.sessionTokens?.app_same_tenant,
      growth_partner_own_scope: input.sessionTokens?.growth_partner_own_scope,
      merchant: input.sessionTokens?.merchant,
      unrelated_tenant: input.sessionTokens?.unrelated_tenant,
    });
    if (!distinct.ok) {
      step(journal, "SESSIONS", "FAIL", distinct.reason);
      await persist();
      return journal;
    }
    const requiredRoles = [
      "platform_admin",
      "app_same_tenant",
      "growth_partner_own_scope",
      "merchant",
      "unrelated_tenant",
    ] as const;
    for (const role of requiredRoles) {
      const tok = input.sessionTokens?.[role];
      if (!tok || tok.startsWith("dry_run_")) {
        step(journal, "SESSIONS", "BLOCKED", `missing_live_token_${role}`);
        await persist();
        return journal;
      }
    }
    step(journal, "SESSIONS", "PASS", "distinct_authorized_sessions");

    if (!input.backendEvidence) {
      step(journal, "BACKEND_BINDING", "BLOCKED", "missing_binding_preflight_evidence");
      await persist();
      return journal;
    }
    // Env/self-declared authorizedReadConfirmed alone is insufficient — runtime
    // confirmation happens from Staging signed_url host after upload-intent.
    const bindingPre = assertBackendBindingPreflight(input.backendEvidence, input.appOrigin);
    if (!bindingPre.ok) {
      step(journal, "BACKEND_BINDING", bindingPre.status, bindingPre.reason);
      await persist();
      return journal;
    }
    step(
      journal,
      "BACKEND_BINDING",
      "NOT_RUN",
      "preflight_ok_await_runtime_signed_url_host_confirm",
    );
    if (!yesV4.ok) {
      await persist();
      return journal;
    }
  } else {
    step(journal, "EXECUTE_FLAG", "NOT_RUN", "dry_run");
    step(journal, "BACKEND_BINDING", "NOT_RUN", "dry_run_skips_live_binding");
  }

  const adminToken =
    input.mode === "live"
      ? (input.sessionTokens?.platform_admin ?? null)
      : (input.sessionTokens?.platform_admin ?? "dry_run_admin");
  const appToken =
    input.mode === "live"
      ? (input.sessionTokens?.app_same_tenant ?? null)
      : (input.sessionTokens?.app_same_tenant ?? "dry_run_app");
  const growthToken =
    input.mode === "live"
      ? (input.sessionTokens?.growth_partner_own_scope ?? null)
      : (input.sessionTokens?.growth_partner_own_scope ?? "dry_run_growth");
  const merchantToken =
    input.mode === "live"
      ? (input.sessionTokens?.merchant ?? null)
      : (input.sessionTokens?.merchant ?? "dry_run_merchant");

  if (input.mode === "live" && (!adminToken || !appToken || !growthToken || !merchantToken)) {
    step(journal, "SESSIONS", "BLOCKED", "live_tokens_incomplete");
    await persist();
    return journal;
  }

  // Signed-out negative
  const unauth = await input.http({
    method: "GET",
    path: "/api/platform-kompis-knowledge-video/list",
    token: null,
  });
  if (unauth.status === 401) {
    step(journal, "SIGNED_OUT_LIST", "PASS", "401");
  } else {
    step(journal, "SIGNED_OUT_LIST", "FAIL", `status=${unauth.status}`);
    if (input.mode === "live") {
      await persist();
      return journal;
    }
  }
  await persist();

  /** Only IDs verified via upload-intent + create_draft marker match may be archived. */
  let verifiedRunVideoId = "";
  let orphanStoragePath: string | null = null;
  try {
    const fixtureBytes = readFileSync(input.fixtureAbsolutePath);
    const fixtureSha = createHash("sha256").update(fixtureBytes).digest("hex");
    await persist();
    const intent = await input.http({
      method: "POST",
      path: "/api/platform-kompis-knowledge-video/upload-intent",
      token: adminToken,
      body: {
        filename: "synth-v3.mp4",
        mime_type: "video/mp4",
        byte_size: fixtureBytes.byteLength,
      },
    });
    if (!requireOkPayload(intent) || typeof intent.json.storage_path !== "string") {
      step(
        journal,
        "UPLOAD_INTENT",
        intent.status === 409 ? "BLOCKED" : "FAIL",
        `status=${intent.status} error=${String(intent.json.error ?? "")}`,
      );
      await persist();
      if (input.mode === "live") return journal;
    } else {
      const intentVideoId = String(intent.json.video_id ?? "");
      const storagePath = String(intent.json.storage_path);
      orphanStoragePath = storagePath;
      const ttl = Number(intent.json.ttl_seconds ?? 0);
      if (!intentVideoId || !/^[0-9a-f-]{36}$/i.test(intentVideoId)) {
        step(journal, "UPLOAD_INTENT", "FAIL", "missing_or_invalid_video_id");
        await persist();
        if (input.mode === "live") return journal;
      } else if (ttl <= 0 || ttl > KOMPIS_KNOWLEDGE_VIDEO_SIGNED_URL_TTL_SECONDS) {
        step(journal, "UPLOAD_INTENT_TTL", "FAIL", `ttl=${ttl}`);
        await persist();
        if (input.mode === "live") return journal;
      } else {
        step(journal, "UPLOAD_INTENT", "PASS", `path=${storagePath}`);
      }
      journal.storagePaths.push(storagePath);
      await persist();

      const uploadUrl = typeof intent.json.signed_url === "string" ? intent.json.signed_url : "";
      if (input.mode === "live") {
        if (!uploadUrl) {
          step(journal, "BACKEND_BINDING", "FAIL", "missing_signed_upload_url");
          await persist();
          return journal;
        }
        const storageOk = assertStagingStorageUrl(uploadUrl, STAGING_SUPABASE_API_HOST);
        if (!storageOk.ok) {
          step(journal, "BACKEND_BINDING", "FAIL", storageOk.reason);
          await persist();
          return journal;
        }
        const ref = extractProjectRefFromSupabaseHost(storageOk.host);
        if (ref !== STAGING_KOMPIS_VIDEO_PROJECT_REF) {
          step(journal, "BACKEND_BINDING", "FAIL", `runtime_host_ref_${ref ?? "none"}`);
          await persist();
          return journal;
        }
        step(journal, "BACKEND_BINDING", "PASS", `runtime_signed_url_host_${ref}`);
      }

      if (!uploadUrl && input.mode === "live") {
        step(journal, "STORAGE_UPLOAD", "FAIL", "missing_signed_upload_url");
        await persist();
        return journal;
      }
      await persist();
      const uploaded = await input.http({
        method: "PUT",
        path: uploadUrl || "/mock-signed-upload",
        token: null,
        rawBody: fixtureBytes,
        contentType: "video/mp4",
      });
      if (uploaded.status >= 200 && uploaded.status < 300) {
        step(journal, "STORAGE_UPLOAD", "PASS", `status=${uploaded.status}`);
      } else {
        step(journal, "STORAGE_UPLOAD", "FAIL", `status=${uploaded.status}`);
        await persist();
        if (input.mode === "live") return journal;
      }
      await persist();

      const create = await input.http({
        method: "POST",
        path: "/api/platform-kompis-knowledge-video/actions",
        token: adminToken,
        body: {
          action: "create_draft",
          title: `${journal.marker} draft`,
          description: `${journal.marker} synthetic lifecycle`,
          source: "upload_mp4",
          storage_path: storagePath,
          mime_type: "video/mp4",
          byte_size: fixtureBytes.byteLength,
          audiences: ["app_customer", "growth_partner"],
          locales,
          product_refs: [],
          panel_refs: [],
          id: intentVideoId || undefined,
        },
      });
      const resolved = resolveVerifiedRunVideoId({
        createResponse: create,
        intentVideoId,
        marker: journal.marker,
      });
      if (!requireOkPayload(create) || !resolved.ok) {
        step(
          journal,
          "CREATE_DRAFT",
          "FAIL",
          `status=${create.status} reason=${resolved.ok ? "ok" : resolved.reason}`,
        );
        await persist();
        if (input.mode === "live") {
          step(
            journal,
            "ORPHAN_STORAGE",
            "BLOCKED",
            `path=${storagePath} — separate recovery approval required; no broad cleanup`,
          );
          return journal;
        }
      } else {
        verifiedRunVideoId = resolved.id;
        journal.videoIds = [verifiedRunVideoId];
        orphanStoragePath = null;
        step(journal, "CREATE_DRAFT", "PASS", `id=${verifiedRunVideoId}`);
      }
      await persist();

      if (!verifiedRunVideoId) {
        step(journal, "CREATE_DRAFT", "FAIL", "no_verified_run_video_id");
        if (input.mode === "live") return journal;
      }

      const videoId = verifiedRunVideoId || intentVideoId;
      for (const action of ["set_preview", "publish_internal"] as const) {
        if (!verifiedRunVideoId && input.mode === "live") break;
        await persist();
        const res = await input.http({
          method: "POST",
          path: "/api/platform-kompis-knowledge-video/actions",
          token: adminToken,
          body: {
            action,
            id: videoId,
            audiences: ["app_customer", "growth_partner"],
          },
        });
        if (!requireOkPayload(res)) {
          step(journal, action.toUpperCase(), "FAIL", `status=${res.status}`);
          await persist();
          if (input.mode === "live") return journal;
        } else {
          step(journal, action.toUpperCase(), "PASS", `id=${videoId}`);
        }
        await persist();
      }

      const appAuth = await input.http({
        method: "GET",
        path: "/api/platform-kompis-knowledge-video/authorized?workspace=app&locale=en",
        token: appToken,
      });
      const appRecs = Array.isArray(appAuth.json.recommendations) ? appAuth.json.recommendations : [];
      const appHasExact = appRecs.some(
        (r) =>
          typeof r === "object" &&
          r !== null &&
          String((r as { videoId?: string }).videoId ?? "") === videoId,
      );
      if (requireOkPayload(appAuth) && appHasExact) {
        step(journal, "APP_AUTHORIZED", "PASS", `id=${videoId}`);
      } else {
        step(
          journal,
          "APP_AUTHORIZED",
          "FAIL",
          `status=${appAuth.status} exact_id=${appHasExact}`,
        );
        if (input.mode === "live") {
          await persist();
          return journal;
        }
      }

      const growthAuth = await input.http({
        method: "GET",
        path: "/api/platform-kompis-knowledge-video/authorized?workspace=growth_partner&locale=en",
        token: growthToken,
      });
      const growthRecs = Array.isArray(growthAuth.json.recommendations)
        ? growthAuth.json.recommendations
        : [];
      const growthHasExact = growthRecs.some(
        (r) =>
          typeof r === "object" &&
          r !== null &&
          String((r as { videoId?: string }).videoId ?? "") === videoId,
      );
      if (requireOkPayload(growthAuth) && growthHasExact) {
        step(journal, "GROWTH_AUTHORIZED", "PASS", `id=${videoId}`);
      } else {
        step(
          journal,
          "GROWTH_AUTHORIZED",
          "FAIL",
          `status=${growthAuth.status} exact_id=${growthHasExact}`,
        );
        if (input.mode === "live") {
          await persist();
          return journal;
        }
      }

      const merchant = await input.http({
        method: "GET",
        path: "/api/platform-kompis-knowledge-video/authorized?workspace=merchant_sales_partner&locale=en",
        token: merchantToken,
      });
      if (
        merchant.status === 403 ||
        merchant.json.error === "merchant_excluded" ||
        merchant.json.error === "workspace_not_allowed"
      ) {
        step(journal, "MERCHANT_DENIED", "PASS", `status=${merchant.status}`);
      } else {
        step(journal, "MERCHANT_DENIED", "FAIL", `status=${merchant.status}`);
      }

      const merchantPlayback = await input.http({
        method: "POST",
        path: "/api/platform-kompis-knowledge-video/signed-playback",
        token: merchantToken,
        body: { video_id: videoId, workspace: "merchant_sales_partner", locale: "en" },
      });
      if (
        merchantPlayback.status === 403 ||
        merchantPlayback.status === 401 ||
        merchantPlayback.json.authorized === false ||
        merchantPlayback.json.error
      ) {
        step(journal, "MERCHANT_PLAYBACK_DENIED", "PASS", `status=${merchantPlayback.status}`);
      } else {
        step(journal, "MERCHANT_PLAYBACK_DENIED", "FAIL", `status=${merchantPlayback.status}`);
      }

      const anonPlayback = await input.http({
        method: "POST",
        path: "/api/platform-kompis-knowledge-video/signed-playback",
        token: null,
        body: { video_id: videoId, workspace: "app", locale: "en" },
      });
      if (anonPlayback.status === 401 || anonPlayback.status === 403 || anonPlayback.json.ok !== true) {
        step(journal, "SIGNED_OUT_PLAYBACK_DENIED", "PASS", `status=${anonPlayback.status}`);
      } else {
        step(journal, "SIGNED_OUT_PLAYBACK_DENIED", "FAIL", `status=${anonPlayback.status}`);
      }

      const playback = await input.http({
        method: "POST",
        path: "/api/platform-kompis-knowledge-video/signed-playback",
        token: appToken,
        body: { video_id: videoId, workspace: "app", locale: "en" },
      });
      const expiresIn = Number(playback.json.expiresIn ?? 0);
      if (
        requireOkPayload(playback) &&
        playback.json.authorized === true &&
        typeof playback.json.signedUrl === "string" &&
        expiresIn > 0 &&
        expiresIn <= KOMPIS_KNOWLEDGE_VIDEO_SIGNED_URL_TTL_SECONDS
      ) {
        step(
          journal,
          "SIGNED_PLAYBACK",
          "PASS",
          `ttl=${expiresIn} bucket=${KOMPIS_KNOWLEDGE_VIDEO_STORAGE_BUCKET}`,
        );
        const media = await input.http({
          method: "GET",
          path: String(playback.json.signedUrl),
          token: null,
        });
        const body = media.bodyBytes ?? new Uint8Array();
        const bytes = body.byteLength;
        const mediaSha = createHash("sha256").update(body).digest("hex");
        if (
          media.status >= 200 &&
          media.status < 300 &&
          bytes > 1024 &&
          mediaSha === fixtureSha
        ) {
          step(journal, "PLAYBACK_BYTES", "PASS", `bytes=${bytes} sha256=${mediaSha}`);
        } else if (media.status >= 200 && media.status < 300 && bytes > 1024) {
          step(
            journal,
            "PLAYBACK_BYTES",
            "FAIL",
            `sha256_mismatch_or_size status=${media.status} bytes=${bytes}`,
          );
        } else {
          step(journal, "PLAYBACK_BYTES", "FAIL", `status=${media.status} bytes=${bytes}`);
        }
        step(
          journal,
          "SIGNED_PLAYBACK_TTL_EXPIRY",
          "NOT_RUN",
          "bounded_wait_deferred_no_automatic_live_retry",
        );
        step(
          journal,
          "BROWSER_PLAYBACK",
          "NOT_RUN",
          "authenticated_browser_playback_requires_owner_session",
        );
      } else if (playback.json.mintPendingStorageYes === true) {
        step(journal, "SIGNED_PLAYBACK", "BLOCKED", "storage_mint_pending");
      } else {
        step(journal, "SIGNED_PLAYBACK", "FAIL", `status=${playback.status}`);
      }
      await persist();
    }
  } finally {
    try {
      // Archive only verified current-run ID — never first arbitrary list item.
      const ids = verifiedRunVideoId ? [verifiedRunVideoId] : [];
      if (ids.length > 0 && adminToken) {
        for (const id of ids) {
          await persist();
          const archive = await input.http({
            method: "POST",
            path: "/api/platform-kompis-knowledge-video/actions",
            token: adminToken,
            body: { action: "archive", id },
          });
          if (!requireOkPayload(archive)) {
            step(journal, "ARCHIVE", "BLOCKED", `status=${archive.status} id=${id}`);
          } else {
            step(journal, "ARCHIVE", "PASS", `videoId=${id}`);
          }
          await persist();
        }

        if (appToken && verifiedRunVideoId) {
          const after = await input.http({
            method: "GET",
            path: "/api/platform-kompis-knowledge-video/authorized?workspace=app&locale=en",
            token: appToken,
          });
          if (!requireOkPayload(after) || !Array.isArray(after.json.recommendations)) {
            step(
              journal,
              "POST_ARCHIVE_DENY",
              "FAIL",
              `authorized_read_invalid status=${after.status}`,
            );
          } else {
            const still = after.json.recommendations.some(
              (r) =>
                typeof r === "object" &&
                r !== null &&
                String((r as { videoId?: string }).videoId ?? "") === verifiedRunVideoId,
            );
            if (!still) step(journal, "POST_ARCHIVE_DENY", "PASS", "exact_id_absent");
            else step(journal, "POST_ARCHIVE_DENY", "FAIL", "still_recommended");
          }
        }
      } else if (input.mode === "live") {
        step(journal, "ARCHIVE", "NOT_RUN", "no_verified_run_ids");
        if (orphanStoragePath) {
          step(
            journal,
            "ORPHAN_STORAGE",
            "BLOCKED",
            `path=${orphanStoragePath} — separate recovery approval required`,
          );
        }
      }
    } catch (cleanupErr) {
      step(
        journal,
        "CLEANUP_RECOVERY",
        "BLOCKED",
        `cleanup_error=${redactSensitiveEvidence(String((cleanupErr as Error)?.message ?? cleanupErr))}`,
      );
    }
  }

  step(
    journal,
    "CLEANUP_POLICY",
    "PASS",
    `archive_only_ids=${journal.videoIds.join(",") || "none"}`,
  );
  await persist();
  return journal;
}
