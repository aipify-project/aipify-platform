/**
 * Published appearance snapshot adapter — outside public-chain freeze.
 * Feature owner: CUSTOMER APP.
 *
 * SQL candidate not applied: publish/public-read stay fail-closed until owner YES.
 */

import {
  PUBLIC_APPEARANCE_DTO_DEFAULTS,
  toPublicAppearanceDto,
  toPublicAppearanceThemeDto,
  type PublicAppearanceDtoV1,
  type PublicAppearanceThemeDtoV1,
} from "./public-appearance-dto";

export const WEBSITE_KOMPIS_APPEARANCE_PUBLISHED_SQL = {
  path: "docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql",
  sha256: "9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a",
  grantsPath:
    "docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql",
  grantsSha256: "2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0",
  stagingProjectRef: "auedugihkduoaikfusqe",
  productionProjectRef: "qbcqoixhrvhnuwphefvw",
  applyBlockedUntilOwnerYes: true,
  /** Per-install publish (theme_core) — Staging applied; Production pending. */
  publishRpc: "publish_website_kompis_appearance_settings_for_install",
  publicReadRpc: "get_public_website_kompis_appearance_published",
} as const;

/** Hard-false until public-chain YES + visitor bind — never invent visitor_bound. */
export const WEBSITE_KOMPIS_APPEARANCE_PUBLISH_LIVE = false;

export type PublishedAppearanceRead =
  | { kind: "defaults"; dto: PublicAppearanceDtoV1 }
  | { kind: "published"; dto: PublicAppearanceDtoV1 }
  | { kind: "unavailable"; reason: "not_activated" | "install_not_found" | "domain_not_bound" };

export type PublishedAppearanceThemeRead =
  | { kind: "defaults"; dto: PublicAppearanceThemeDtoV1 }
  | { kind: "published"; dto: PublicAppearanceThemeDtoV1 }
  | { kind: "unavailable"; reason: "not_activated" | "install_not_found" | "domain_not_bound" };

export function projectPublishedAppearanceFromRpc(data: unknown): PublishedAppearanceRead {
  if (!data || typeof data !== "object") {
    return { kind: "defaults", dto: { ...PUBLIC_APPEARANCE_DTO_DEFAULTS } };
  }
  const row = data as Record<string, unknown>;
  if (row.ok === false) {
    const err = typeof row.error === "string" ? row.error : "";
    if (err === "install_not_found") {
      return { kind: "unavailable", reason: "install_not_found" };
    }
    if (err === "domain_not_bound") {
      return { kind: "unavailable", reason: "domain_not_bound" };
    }
    return { kind: "defaults", dto: { ...PUBLIC_APPEARANCE_DTO_DEFAULTS } };
  }
  const dto = toPublicAppearanceDto({
    accentToken: row.accent_token,
    welcomeMessage: row.welcome_message,
    showBranding: row.show_branding,
  });
  if (row.exists === true) {
    return { kind: "published", dto };
  }
  return { kind: "defaults", dto };
}

/** Theme-aware projector for APP preview / future public bind (outside freeze). */
export function projectPublishedAppearanceThemeFromRpc(
  data: unknown,
): PublishedAppearanceThemeRead {
  const defaults = toPublicAppearanceThemeDto({});
  if (!data || typeof data !== "object") {
    return { kind: "defaults", dto: defaults };
  }
  const row = data as Record<string, unknown>;
  if (row.ok === false) {
    const err = typeof row.error === "string" ? row.error : "";
    if (err === "install_not_found") {
      return { kind: "unavailable", reason: "install_not_found" };
    }
    if (err === "domain_not_bound") {
      return { kind: "unavailable", reason: "domain_not_bound" };
    }
    return { kind: "defaults", dto: defaults };
  }
  const dto = toPublicAppearanceThemeDto({
    themeId: row.theme_id,
    themeTokens: row.theme_tokens,
    accentToken: row.accent_token,
    welcomeMessage: row.welcome_message,
    showBranding: row.show_branding,
  });
  if (row.exists === true) {
    return { kind: "published", dto };
  }
  return { kind: "defaults", dto };
}

export function publishAppearanceFailClosed(): {
  ok: false;
  reason: "not_activated";
  saved: false;
} {
  return { ok: false, reason: "not_activated", saved: false };
}
