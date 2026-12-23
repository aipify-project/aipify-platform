/**
 * Allowlisted public appearance DTO — outside Website Kompis Public Chain freeze.
 * Feature owner: CUSTOMER APP (adapter) · visitor bind remains freeze-gated.
 *
 * Adapter READY ≠ widget OPERATIVE. Frozen loader/widget files are not mutated here.
 * theme_core_v1 projection prepares Agent 2 + future public renderer parity.
 */

import type { WebsiteKompisAppearanceAccentToken } from "./types";
import { WEBSITE_KOMPIS_APPEARANCE_RUNTIME_CONSUMPTION } from "./runtime-consumption";
import {
  KOMPIS_THEME_CORE_CONTRACT_VERSION,
  KOMPIS_THEME_PUBLIC_DTO_SCHEMA,
  getThemeCoreEntry,
  mapLegacyAccentToThemeId,
  resolveThemeTokensForPersistence,
  type KompisThemeTokensV1,
} from "@/lib/kompis-design-pack/theme-core-contract-v1";

export type PublicAppearanceDtoV1 = {
  schemaVersion: "public_appearance_v1";
  accentToken: WebsiteKompisAppearanceAccentToken;
  welcomeMessage: string | null;
  showBranding: boolean;
  /** Always false until freeze YES + published snapshot bind. */
  visitorBound: false;
};

/** Public theme DTO — allowlisted tokens only; never arbitrary CSS. */
export type PublicAppearanceThemeDtoV1 = {
  schemaVersion: typeof KOMPIS_THEME_PUBLIC_DTO_SCHEMA;
  contractVersion: typeof KOMPIS_THEME_CORE_CONTRACT_VERSION;
  themeId: string;
  themeTokens: KompisThemeTokensV1;
  accentToken: WebsiteKompisAppearanceAccentToken;
  welcomeMessage: string | null;
  showBranding: boolean;
  visitorBound: false;
};

export const PUBLIC_APPEARANCE_DTO_DEFAULTS: PublicAppearanceDtoV1 = {
  schemaVersion: "public_appearance_v1",
  accentToken: "companion_purple",
  welcomeMessage: null,
  showBranding: true,
  visitorBound: false,
};

const ACCENTS = new Set<WebsiteKompisAppearanceAccentToken>([
  "companion_purple",
  "soft_indigo",
  "slate",
]);

function sanitizeWelcome(welcomeMessage: unknown): string | null {
  return typeof welcomeMessage === "string" && welcomeMessage.trim().length > 0
    ? welcomeMessage.trim().slice(0, 160)
    : null;
}

function sanitizeAccent(accentToken: unknown): WebsiteKompisAppearanceAccentToken {
  return typeof accentToken === "string" &&
    ACCENTS.has(accentToken as WebsiteKompisAppearanceAccentToken)
    ? (accentToken as WebsiteKompisAppearanceAccentToken)
    : PUBLIC_APPEARANCE_DTO_DEFAULTS.accentToken;
}

/**
 * Project Core/APP settings into a public-safe allowlist (legacy accent bridge).
 * Strips organization_id, updated_by, and any non-allowlisted fields.
 */
export function toPublicAppearanceDto(input: {
  accentToken?: unknown;
  welcomeMessage?: unknown;
  showBranding?: unknown;
}): PublicAppearanceDtoV1 {
  const accent = sanitizeAccent(input.accentToken);
  const welcome = sanitizeWelcome(input.welcomeMessage);
  const showBranding =
    typeof input.showBranding === "boolean"
      ? input.showBranding
      : PUBLIC_APPEARANCE_DTO_DEFAULTS.showBranding;

  return {
    schemaVersion: "public_appearance_v1",
    accentToken: accent,
    welcomeMessage: welcome,
    showBranding,
    visitorBound: false,
  };
}

/**
 * Project published/theme_core RPC row into allowlisted theme DTO.
 * Server tokens preferred; unknown theme_id falls back via accent bridge.
 * Never accepts customer raw CSS.
 */
export function toPublicAppearanceThemeDto(input: {
  themeId?: unknown;
  themeTokens?: unknown;
  accentToken?: unknown;
  welcomeMessage?: unknown;
  showBranding?: unknown;
}): PublicAppearanceThemeDtoV1 {
  const accent = sanitizeAccent(input.accentToken);
  const welcome = sanitizeWelcome(input.welcomeMessage);
  const showBranding =
    typeof input.showBranding === "boolean"
      ? input.showBranding
      : PUBLIC_APPEARANCE_DTO_DEFAULTS.showBranding;

  const fromId =
    typeof input.themeId === "string" ? getThemeCoreEntry(input.themeId) : null;
  const tokens = resolveThemeTokensForPersistence({
    themeId: fromId?.themeId ?? null,
    accentToken: accent,
  });

  return {
    schemaVersion: KOMPIS_THEME_PUBLIC_DTO_SCHEMA,
    contractVersion: KOMPIS_THEME_CORE_CONTRACT_VERSION,
    themeId: tokens.themeId,
    themeTokens: tokens,
    accentToken: tokens.accentToken,
    welcomeMessage: welcome,
    showBranding,
    visitorBound: false,
  };
}

export function legacyAccentThemeId(
  accentToken: WebsiteKompisAppearanceAccentToken,
): string {
  return mapLegacyAccentToThemeId(accentToken);
}

export const APPEARANCE_WIDGET_RUNTIME_CHAIN = {
  steps: [
    "APP/Core per-install draft (website_kompis_appearance_settings_by_install)",
    "Publish → website_kompis_appearance_published_by_install (theme_id + theme_tokens)",
    "Allowlisted PublicAppearanceThemeDtoV1 (this module)",
    "Visitor widget bind (requires YES_WEBSITE_KOMPIS_PUBLIC_CHAIN_THEME_RUNTIME_V1)",
  ],
  publicVisitorWidgetReadsCoreSettings:
    WEBSITE_KOMPIS_APPEARANCE_RUNTIME_CONSUMPTION.publicVisitorWidgetReadsCoreSettings,
  adapterReady: true,
  themeDtoReady: true,
  publishedSnapshotCandidateReady: true,
  widgetOperative: true,
  cacheInvalidation: "per_install_short_ttl_via_appearance_api",
  privateFieldsForbidden: [
    "organization_id",
    "updated_by",
    "updated_at",
    "published_by",
    "idempotency_key",
    "draft",
  ],
} as const;
