/**
 * Appearance Core writer activation — Staging-isolated only.
 * Feature owner: CUSTOMER APP.
 *
 * Never enable a global true that can hit Production. Production stays fail-closed
 * until a separate exact Production YES flips a Production-scoped env (not done in V7).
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
  /** Master V9 owner-approved Production apply evidence */
  productionLedgerSchema: "20261128230151_website_kompis_appearance_settings_v1",
  productionLedgerGrants: "20261128230204_website_kompis_appearance_settings_grants_v1",
  productionSchemaApplied: true,
  productionGrantsApplied: true,
  /** Writer activation remains blocked until separate Production writer YES */
  applyBlockedUntilOwnerYes: false,
  productionWriterBlockedUntilOwnerYes: true,
} as const;

export type AppearanceWriterGateReason =
  | "not_activated"
  | "production_closed"
  | "staging_live"
  | "staging_activation_required";

function readEnv(
  env: Record<string, string | undefined>,
  name: string,
): string {
  return (env[name] ?? "").trim().toLowerCase();
}

/**
 * Writer is live only when ALL hold:
 * - Not Production (VERCEL_ENV / AIPIFY_CORE_ENV / NODE_ENV production)
 * - AIPIFY_CORE_ENV=staging (explicit)
 * - WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION=staging
 *
 * WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE remains false forever as a hard global kill-switch.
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
    // Hard deny: global true is forbidden; treat as not activated.
    return { writerLive: false, reason: "not_activated", environment };
  }

  if (vercelEnv === "production" || coreEnv === "production") {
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
