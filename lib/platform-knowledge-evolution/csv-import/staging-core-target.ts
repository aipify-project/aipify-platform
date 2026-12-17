/**
 * Staging Core target detection for KC gates that are YES-approved on Staging only.
 * Production requires a separate exact owner YES — never infer from Staging PASS.
 */

const STAGING_CORE_REF = "auedugihkduoaikfusqe";

export function isAipifyStagingCoreTarget(
  supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "",
): boolean {
  return supabaseUrl.includes(STAGING_CORE_REF);
}

/** Explicit override for CI / local Staging-linked runtimes. */
export function isKcBulkAuthenticatedActorE2ePassEnv(): boolean {
  return process.env.AIPIFY_KC_BULK_AUTHENTICATED_ACTOR_E2E === "PASS";
}
