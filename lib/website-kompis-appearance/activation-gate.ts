/**
 * Appearance Core writer activation — Staging + Production-scoped paths.
 * Feature owner: CUSTOMER APP.
 *
 * WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE remains false forever as a hard global kill-switch.
 * Production YES (Bedrift Enterprise Complete V1): require BOTH
 *   AIPIFY_CORE_ENV=production AND WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=production
 *   on a verified Production target (VERCEL_ENV=production).
 * Staging never uses production activation; Production never uses staging activation.
 */

export const WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE = false;

export const WEBSITE_KOMPIS_APPEARANCE_RPC = {
  read: "get_website_kompis_appearance_settings",
  write: "upsert_website_kompis_appearance_settings",
} as const;

export const WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE = {
  path: "docs/platform/sql-candidates/website_kompis_appearance_settings_v1.sql",
  sha256: "6a95f4dc9f1dcd3aaf12146da914de9034a576521c16a3fc44020b7ec614f696",
  grantsPath: "docs/platform/sql-candidates/website_kompis_appearance_settings_grants_v1.sql",
  grantsSha256: "e9670e813b5040cec48b5c1402cbf3a97da96d52a875eeeca2c115d757d8c934",
  stagingProjectRef: "auedugihkduoaikfusqe",
  productionProjectRef: "qbcqoixhrvhnuwphefvw",
  stagingLedgerSchema: "20261128222557_website_kompis_appearance_settings_v1",
  stagingLedgerGrants: "20261128222606_website_kompis_appearance_settings_grants_v1",
  productionLedgerSchema: "20261128230151_website_kompis_appearance_settings_v1",
  productionLedgerGrants: "20261128230204_website_kompis_appearance_settings_grants_v1",
  productionSchemaApplied: true,
  productionGrantsApplied: true,
  applyBlockedUntilOwnerYes: false,
  /** Code path ready; runtime still requires Production env pair (not Staging reuse). */
  productionWriterBlockedUntilOwnerYes: false,
  productionWriterRequiresEnv: {
    AIPIFY_CORE_ENV: "production",
    WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION: "production",
    VERCEL_ENV: "production",
  },
} as const;

export type AppearanceWriterGateReason =
  | "not_activated"
  | "production_closed"
  | "production_activation_required"
  | "production_live"
  | "staging_live"
  | "staging_activation_required";

function readEnv(
  env: Record<string, string | undefined>,
  name: string,
): string {
  return (env[name] ?? "").trim().toLowerCase();
}

/**
 * Writer is live only when an env-scoped path matches:
 * - Staging: AIPIFY_CORE_ENV=staging AND WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=staging
 *   (never when VERCEL_ENV/core is production)
 * - Production: AIPIFY_CORE_ENV=production AND WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=production
 *   AND VERCEL_ENV=production
 *
 * Global WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE=true is forbidden (always not_activated).
 */
export function resolveWebsiteKompisAppearanceWriterGate(
  env: Record<string, string | undefined> = process.env,
): {
  writerLive: boolean;
  reason: AppearanceWriterGateReason;
  environment: string;
} {
  const vercelEnv = readEnv(env, "VERCEL_ENV") || readEnv(env, "NODE_ENV") || "development";
  const coreEnv = readEnv(env, "AIPIFY_CORE_ENV");
  const activation = readEnv(env, "WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION");
  const environment = coreEnv || vercelEnv;

  if (WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE) {
    return { writerLive: false, reason: "not_activated", environment };
  }

  // Production-scoped activation (owner YES) — cannot reuse Staging activation value.
  if (
    coreEnv === "production" &&
    activation === "production" &&
    vercelEnv === "production"
  ) {
    return { writerLive: true, reason: "production_live", environment };
  }

  if (vercelEnv === "production" || coreEnv === "production") {
    if (coreEnv === "production" && activation !== "production") {
      return { writerLive: false, reason: "production_activation_required", environment };
    }
    return { writerLive: false, reason: "production_closed", environment };
  }

  if (coreEnv === "staging" && activation === "staging") {
    return { writerLive: true, reason: "staging_live", environment };
  }

  if (coreEnv === "staging") {
    return { writerLive: false, reason: "staging_activation_required", environment };
  }

  return { writerLive: false, reason: "not_activated", environment };
}
