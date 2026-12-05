/**
 * Fail-closed guards for Kompis Knowledge Video Staging lifecycle runner v2.
 * Local / unit-testable. Does not execute Staging writes.
 */

export const STAGING_KOMPIS_VIDEO_PROJECT_REF = "auedugihkduoaikfusqe" as const;
export const PRODUCTION_KOMPIS_VIDEO_PROJECT_REF = "qbcqoixhrvhnuwphefvw" as const;

/** V2 token — revoked for execution; superseded by V3. */
export const STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V2 =
  "YES_PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_V2_AUEDUGIH" as const;

/** V3 token — HOLD / superseded by executable V4 pack (preflight-only CLI). */
export const STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V3 =
  "YES_PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_V3_AUEDUGIH" as const;

/** Current exact YES token for executable real-route Staging lifecycle package. */
export const STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4 =
  "YES_PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_V4_AUEDUGIH" as const;

export const STAGING_KOMPIS_VIDEO_MARKER_PREFIX = "SYNTH_KV_STAGING_LIFECYCLE_" as const;

export const STAGING_KOMPIS_VIDEO_REQUIRED_SESSION_ROLES = [
  "platform_admin",
  "app_same_tenant",
  "growth_partner_own_scope",
  "merchant",
  "unrelated_tenant",
  "signed_out",
] as const;

export type StagingKompisVideoSessionRole =
  (typeof STAGING_KOMPIS_VIDEO_REQUIRED_SESSION_ROLES)[number];

export type StagingKompisVideoPreflightInput = {
  projectRef: string;
  yesToken: string | null | undefined;
  /** Host of the APP under test (e.g. staging APP origin). */
  appOrigin: string | null | undefined;
  /** Distinct bearer presence flags — never reuse one JWT across roles. */
  sessions: Partial<Record<StagingKompisVideoSessionRole, boolean>>;
  source: "upload_mp4" | "youtube_id" | string;
  cleanupMode: "archive_only" | "delete" | "purge" | string;
  signedUrlTtlSeconds: number;
  locales: readonly string[];
  usesLocalHttpMirror: boolean;
  createsAuthUsers: boolean;
  grantsSuperAdminViaSql: boolean;
  forcesPersistenceEnv: boolean;
  usesServiceRoleAsUserAuth: boolean;
};

export type StagingKompisVideoPreflightResult =
  | { ok: true }
  | { ok: false; status: "BLOCKED" | "FAIL"; reason: string };

const ACTIVE_LOCALES = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;

export function buildStagingLifecycleMarker(runId: string): string {
  const safe = runId.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 48);
  return `${STAGING_KOMPIS_VIDEO_MARKER_PREFIX}${safe || "run"}`;
}

export function assertStagingKompisVideoProjectRef(
  projectRef: string,
): StagingKompisVideoPreflightResult {
  if (!projectRef || projectRef === PRODUCTION_KOMPIS_VIDEO_PROJECT_REF) {
    return {
      ok: false,
      status: "FAIL",
      reason: "production_or_empty_project_ref_forbidden",
    };
  }
  if (projectRef !== STAGING_KOMPIS_VIDEO_PROJECT_REF) {
    return {
      ok: false,
      status: "FAIL",
      reason: "project_ref_must_be_staging_auedugihkduoaikfusqe",
    };
  }
  return { ok: true };
}

export function assertStagingKompisVideoYesToken(
  token: string | null | undefined,
): StagingKompisVideoPreflightResult {
  if (!token) {
    return { ok: false, status: "BLOCKED", reason: "exact_owner_yes_token_missing" };
  }
  if (
    token === "YES_PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_AUEDUGIH" ||
    token === STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V2
  ) {
    return {
      ok: false,
      status: "FAIL",
      reason: "prior_yes_token_revoked_use_v4_token",
    };
  }
  if (token === STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V3) {
    return {
      ok: false,
      status: "FAIL",
      reason: "v3_yes_token_hold_use_v4_executable_token",
    };
  }
  if (token !== STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4) {
    return { ok: false, status: "FAIL", reason: "yes_token_mismatch" };
  }
  return { ok: true };
}

export function assertStagingKompisVideoSessions(
  sessions: Partial<Record<StagingKompisVideoSessionRole, boolean>>,
): StagingKompisVideoPreflightResult {
  for (const role of STAGING_KOMPIS_VIDEO_REQUIRED_SESSION_ROLES) {
    if (role === "signed_out") continue;
    if (!sessions[role]) {
      return {
        ok: false,
        status: "BLOCKED",
        reason: `missing_authorized_session_${role}`,
      };
    }
  }
  return { ok: true };
}

export function preflightStagingKompisVideoLifecycleRunner(
  input: StagingKompisVideoPreflightInput,
): StagingKompisVideoPreflightResult {
  const refCheck = assertStagingKompisVideoProjectRef(input.projectRef);
  if (!refCheck.ok) return refCheck;

  if (input.createsAuthUsers || input.grantsSuperAdminViaSql) {
    return {
      ok: false,
      status: "FAIL",
      reason: "auth_user_create_or_super_admin_sql_forbidden",
    };
  }
  if (input.usesServiceRoleAsUserAuth) {
    return {
      ok: false,
      status: "FAIL",
      reason: "service_role_must_not_substitute_user_authorization",
    };
  }
  if (input.usesLocalHttpMirror) {
    return {
      ok: false,
      status: "FAIL",
      reason: "local_http_mirror_not_valid_e2e_proof",
    };
  }
  if (input.forcesPersistenceEnv) {
    return {
      ok: false,
      status: "FAIL",
      reason: "must_not_force_persistence_env_in_runner",
    };
  }
  if (input.cleanupMode !== "archive_only") {
    return {
      ok: false,
      status: "FAIL",
      reason: "cleanup_must_be_archive_only_no_delete_purge",
    };
  }
  if (input.source !== "upload_mp4") {
    return {
      ok: false,
      status: "FAIL",
      reason: "source_must_be_upload_mp4_not_youtube",
    };
  }
  if (
    input.signedUrlTtlSeconds <= 0 ||
    input.signedUrlTtlSeconds > 120
  ) {
    return {
      ok: false,
      status: "FAIL",
      reason: "signed_url_ttl_must_be_1_to_120_seconds",
    };
  }
  for (const locale of ACTIVE_LOCALES) {
    if (!input.locales.includes(locale)) {
      return {
        ok: false,
        status: "FAIL",
        reason: `missing_active_locale_${locale}`,
      };
    }
  }
  if (!input.appOrigin || !/^https:\/\//i.test(input.appOrigin)) {
    return {
      ok: false,
      status: "BLOCKED",
      reason: "https_app_origin_required",
    };
  }
  if (/aipify\.tech/i.test(input.appOrigin)) {
    return { ok: false, status: "FAIL", reason: "aipify_tech_forbidden" };
  }

  const yes = assertStagingKompisVideoYesToken(input.yesToken);
  if (!yes.ok) return yes;

  const sessions = assertStagingKompisVideoSessions(input.sessions);
  if (!sessions.ok) return sessions;

  return { ok: true };
}

export function stagingKompisVideoHistoricalRunnerForbidden(): StagingKompisVideoPreflightResult {
  return {
    ok: false,
    status: "FAIL",
    reason:
      "historical_runner_kompis-knowledge-video-http-e2e-staging.mjs_is_not_approved_use_v3",
  };
}
