/**
 * Live Staging lifecycle gates — every entry (wrapper + direct) must call these.
 * Never construct approval (YES/EXECUTE/sessions/binding) from constants alone.
 */

import {
  PRODUCTION_KOMPIS_VIDEO_PROJECT_REF,
  STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4,
  STAGING_KOMPIS_VIDEO_PROJECT_REF,
  assertStagingKompisVideoYesToken,
  type StagingKompisVideoPreflightResult,
  type StagingKompisVideoSessionRole,
} from "./staging-lifecycle-runner-guards";
export function assertDistinctSessionTokens(tokens: Record<string, string | undefined>): {
  ok: true;
} | { ok: false; reason: string } {
  const values = Object.entries(tokens)
    .filter(([, v]) => typeof v === "string" && v.length > 0)
    .map(([k, v]) => [k, v as string] as const);
  if (values.length < 2) return { ok: true };
  const seen = new Map<string, string>();
  for (const [role, token] of values) {
    const prev = seen.get(token);
    if (prev) {
      return { ok: false, reason: `duplicate_credential_across_roles_${prev}_and_${role}` };
    }
    seen.set(token, role);
  }
  return { ok: true };
}

/**
 * Sealed allowlist of verified Staging APP HTTPS origins for Kompis video E2E.
 * Empty until owner seals the exact verified Staging host (never invent Production aliases).
 */
export const STAGING_KOMPIS_VIDEO_APPROVED_APP_ORIGINS: readonly string[] = [];

/** Production / public aliases that must never receive Staging session tokens. */
export const FORBIDDEN_KOMPIS_VIDEO_APP_ORIGINS: readonly string[] = [
  "https://app.aipify.ai",
  "https://aipify.ai",
  "https://www.aipify.ai",
  "https://super.aipify.ai",
  "https://aipify-platform.vercel.app",
  "https://aipify.vercel.app",
] as const;

export type LiveGateEnv = {
  yesToken: string | null | undefined;
  executeRaw: string | null | undefined;
  appOrigin: string | null | undefined;
  observedProjectRef: string | null | undefined;
  observedOrigin: string | null | undefined;
  bindingAuthorizedReadRaw: string | null | undefined;
  /** Optional path/label describing the authorized read that proved binding — not a secret. */
  bindingEvidenceSource: string | null | undefined;
  sessionTokens: Partial<
    Record<Exclude<StagingKompisVideoSessionRole, "signed_out">, string | undefined>
  >;
};

export type LiveGateOk = {
  ok: true;
  yesToken: typeof STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4;
  executeFlag: true;
  appOrigin: string;
  sessionsPresent: Partial<Record<StagingKompisVideoSessionRole, boolean>>;
  sessionTokens: Partial<Record<Exclude<StagingKompisVideoSessionRole, "signed_out">, string>>;
  /**
   * Binding is never fully confirmed from env alone.
   * Entry must pass authorizedReadConfirmed=false; orchestrator upgrades after
   * observing Staging signed_url host at runtime.
   */
  backendEvidencePending: {
    observedProjectRef: string;
    observedOrigin: string;
    authorizedReadConfirmed: false;
    evidenceSource: string;
  };
};

export function normalizeHttpsOrigin(origin: string | null | undefined): string {
  return `${origin ?? ""}`.trim().replace(/\/$/, "");
}

export function assertStrictStagingAppOrigin(
  originRaw: string | null | undefined,
  approvedOrigins: readonly string[] = STAGING_KOMPIS_VIDEO_APPROVED_APP_ORIGINS,
): StagingKompisVideoPreflightResult & { origin?: string } {
  const origin = normalizeHttpsOrigin(originRaw);
  if (!origin) {
    return { ok: false, status: "BLOCKED", reason: "staging_app_origin_missing" };
  }
  let u: URL;
  try {
    u = new URL(origin);
  } catch {
    return { ok: false, status: "FAIL", reason: "invalid_origin" };
  }
  if (u.protocol !== "https:") return { ok: false, status: "FAIL", reason: "https_required" };
  if (u.search || u.hash || (u.pathname && u.pathname !== "/")) {
    return { ok: false, status: "FAIL", reason: "app_origin_must_be_https_origin_without_path" };
  }
  if (!/^https:\/\/[^/]+$/i.test(origin)) {
    return { ok: false, status: "FAIL", reason: "app_origin_must_be_https_origin_without_path" };
  }
  if (u.username || u.password) {
    return { ok: false, status: "FAIL", reason: "origin_must_not_include_credentials" };
  }
  if (u.hostname === "aipify.tech" || u.hostname.endsWith(".aipify.tech")) {
    return { ok: false, status: "FAIL", reason: "aipify_tech_forbidden" };
  }
  const lower = origin.toLowerCase();
  for (const forbidden of FORBIDDEN_KOMPIS_VIDEO_APP_ORIGINS) {
    if (lower === forbidden.toLowerCase()) {
      return { ok: false, status: "FAIL", reason: "production_alias_forbidden" };
    }
  }
  // git-main Production alias pattern
  if (/aipify-platform-git-main/i.test(u.hostname) || /^aipify-platform-iz5z-git-main/i.test(u.hostname)) {
    return { ok: false, status: "FAIL", reason: "production_git_main_alias_forbidden" };
  }
  if (approvedOrigins.length === 0) {
    return {
      ok: false,
      status: "BLOCKED",
      reason: "staging_app_origin_allowlist_empty_owner_must_seal_verified_origin",
    };
  }
  if (!approvedOrigins.includes(origin)) {
    return { ok: false, status: "FAIL", reason: "staging_app_origin_not_in_sealed_allowlist" };
  }
  return { ok: true, origin };
}

export function assertLiveExecutionGates(env: LiveGateEnv): LiveGateOk | (StagingKompisVideoPreflightResult & { ok: false }) {
  const yes = assertStagingKompisVideoYesToken(env.yesToken);
  if (!yes.ok) return yes;
  if (env.executeRaw !== "1") {
    return {
      ok: false,
      status: "BLOCKED",
      reason: "PLATFORM_KOMPIS_VIDEO_STAGING_EXECUTE_required",
    };
  }

  const originCheck = assertStrictStagingAppOrigin(env.appOrigin);
  if (!originCheck.ok) return originCheck;
  const appOrigin = originCheck.origin!;

  const observedOrigin = normalizeHttpsOrigin(env.observedOrigin);
  if (!observedOrigin || observedOrigin !== appOrigin) {
    return {
      ok: false,
      status: "BLOCKED",
      reason: "observed_origin_must_match_approved_app_origin",
    };
  }
  if (env.observedProjectRef !== STAGING_KOMPIS_VIDEO_PROJECT_REF) {
    if (env.observedProjectRef === PRODUCTION_KOMPIS_VIDEO_PROJECT_REF) {
      return { ok: false, status: "FAIL", reason: "production_project_ref_observed" };
    }
    return {
      ok: false,
      status: "BLOCKED",
      reason: "observed_project_ref_must_be_staging_auedugihkduoaikfusqe",
    };
  }
  // Env flag alone is insufficient for authorizedReadConfirmed — require a non-empty
  // evidence source label AND still leave authorizedReadConfirmed=false for orchestrator.
  const evidenceSource = `${env.bindingEvidenceSource ?? ""}`.trim();
  if (env.bindingAuthorizedReadRaw !== "1" || !evidenceSource) {
    return {
      ok: false,
      status: "BLOCKED",
      reason:
        "binding_requires_authorized_read_flag_and_evidence_source_label_runtime_confirm_still_required",
    };
  }

  const roles = [
    "platform_admin",
    "app_same_tenant",
    "growth_partner_own_scope",
    "merchant",
    "unrelated_tenant",
  ] as const;
  const sessionTokens: Partial<
    Record<Exclude<StagingKompisVideoSessionRole, "signed_out">, string>
  > = {};
  const sessionsPresent: Partial<Record<StagingKompisVideoSessionRole, boolean>> = {
    signed_out: true,
  };
  for (const role of roles) {
    const tok = env.sessionTokens[role];
    if (!tok || tok.startsWith("dry_run_")) {
      return { ok: false, status: "BLOCKED", reason: `missing_authorized_session_${role}` };
    }
    sessionTokens[role] = tok;
    sessionsPresent[role] = true;
  }
  const distinct = assertDistinctSessionTokens(sessionTokens);
  if (!distinct.ok) {
    return { ok: false, status: "FAIL", reason: distinct.reason };
  }

  return {
    ok: true,
    yesToken: STAGING_KOMPIS_VIDEO_LIFECYCLE_YES_TOKEN_V4,
    executeFlag: true,
    appOrigin,
    sessionsPresent,
    sessionTokens,
    backendEvidencePending: {
      observedProjectRef: STAGING_KOMPIS_VIDEO_PROJECT_REF,
      observedOrigin: appOrigin,
      authorizedReadConfirmed: false,
      evidenceSource,
    },
  };
}

export function readLiveGateEnvFromProcess(
  env: NodeJS.ProcessEnv = process.env,
): LiveGateEnv {
  return {
    yesToken: env.PLATFORM_KOMPIS_VIDEO_STAGING_LIFECYCLE_YES,
    executeRaw: env.PLATFORM_KOMPIS_VIDEO_STAGING_EXECUTE,
    appOrigin: env.PLATFORM_KOMPIS_VIDEO_STAGING_APP_ORIGIN,
    observedProjectRef: env.PLATFORM_KOMPIS_VIDEO_STAGING_OBSERVED_PROJECT_REF,
    observedOrigin: env.PLATFORM_KOMPIS_VIDEO_STAGING_OBSERVED_ORIGIN,
    bindingAuthorizedReadRaw: env.PLATFORM_KOMPIS_VIDEO_STAGING_BINDING_AUTHORIZED_READ,
    bindingEvidenceSource: env.PLATFORM_KOMPIS_VIDEO_STAGING_BINDING_EVIDENCE_SOURCE,
    sessionTokens: {
      platform_admin: env.PLATFORM_KOMPIS_VIDEO_SESSION_PLATFORM_ADMIN,
      app_same_tenant: env.PLATFORM_KOMPIS_VIDEO_SESSION_APP_SAME_TENANT,
      growth_partner_own_scope: env.PLATFORM_KOMPIS_VIDEO_SESSION_GROWTH_PARTNER_OWN_SCOPE,
      merchant: env.PLATFORM_KOMPIS_VIDEO_SESSION_MERCHANT,
      unrelated_tenant: env.PLATFORM_KOMPIS_VIDEO_SESSION_UNRELATED_TENANT,
    },
  };
}
