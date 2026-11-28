/**
 * Appearance Core writer activation — fail-closed until exact owner YES.
 * Feature owner: CUSTOMER APP. Does not apply SQL or mutate public-chain runtime.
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
  applyBlockedUntilOwnerYes: true,
} as const;

export function resolveWebsiteKompisAppearanceWriterGate(): {
  writerLive: boolean;
  reason: "not_activated" | "live";
} {
  if (!WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE) {
    return { writerLive: false, reason: "not_activated" };
  }
  return { writerLive: true, reason: "live" };
}
