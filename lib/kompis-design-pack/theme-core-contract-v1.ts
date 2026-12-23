/**
 * Design Pack — Theme Core Contract V1 (Agent 1 Core SoR)
 *
 * Feature owner: CUSTOMER APP presentation (Agent 2) consumes this contract.
 * Agent 1 owns persistence, entitlement gates, and public DTO projection.
 * Does NOT mutate Website Kompis Public Chain — visitor bind needs named freeze YES.
 *
 * PRODUCT_VALUE_GAP (current production behavior):
 *   Persisted SoR = accent_token ∈ {companion_purple, soft_indigo, slate} only.
 *   Design Studio premium tiles remapped to those accents → visitor sees color only.
 * This contract defines the real premium theme target. Not product-ready until
 * Core SQL + APP preview + public renderer all consume the same tokens.
 */

import type { WebsiteKompisAppearanceAccentToken } from "@/lib/website-kompis-appearance/types";
import { WEBSITE_KOMPIS_APPEARANCE_ACCENT_SWATCH } from "@/lib/website-kompis-appearance/accent-labels";
import {
  DESIGN_STUDIO_THEME_IDS,
  type DesignStudioThemeId,
} from "./themes";
import { canUsePremiumDesignThemes, resolveDesignPackEntitlement } from "./product";

export const KOMPIS_THEME_CORE_CONTRACT_VERSION = "theme_core_v1" as const;
export const KOMPIS_THEME_PUBLIC_DTO_SCHEMA = "public_appearance_theme_v1" as const;

/** Safe enum tokens only — never arbitrary CSS/HTML/script from customers. */
export const THEME_SURFACE_TOKENS = [
  "canvas_warm",
  "canvas_cool",
  "canvas_dark",
  "canvas_festive",
] as const;
export type ThemeSurfaceToken = (typeof THEME_SURFACE_TOKENS)[number];

export const THEME_HEADER_TOKENS = [
  "solid_accent",
  "soft_gradient",
  "glass_dark",
  "festive_band",
] as const;
export type ThemeHeaderToken = (typeof THEME_HEADER_TOKENS)[number];

export const THEME_BUBBLE_TOKENS = [
  "rounded_soft",
  "rounded_pill",
  "square_soft",
] as const;
export type ThemeBubbleToken = (typeof THEME_BUBBLE_TOKENS)[number];

export const THEME_TYPE_TOKENS = [
  "system_sans",
  "display_soft",
  "executive_serif",
] as const;
export type ThemeTypeToken = (typeof THEME_TYPE_TOKENS)[number];

export const THEME_LAUNCHER_TOKENS = [
  "circle_accent",
  "circle_ring",
  "rounded_square",
] as const;
export type ThemeLauncherToken = (typeof THEME_LAUNCHER_TOKENS)[number];

export const THEME_DECORATION_TOKENS = [
  "none",
  "subtle_sparkle",
  "snow_edge",
  "celebration_dots",
] as const;
export type ThemeDecorationToken = (typeof THEME_DECORATION_TOKENS)[number];

/**
 * Allowlisted visual tokens resolved from theme_id.
 * Agent 2 maps these to approved CSS variables / component variants — no raw CSS input.
 */
export type KompisThemeTokensV1 = {
  schemaVersion: typeof KOMPIS_THEME_CORE_CONTRACT_VERSION;
  themeId: DesignStudioThemeId;
  tier: "standard" | "premium";
  seasonal: boolean;
  /** Legacy bridge — always one of the three Core accents. */
  accentToken: WebsiteKompisAppearanceAccentToken;
  accentHex: string;
  surface: ThemeSurfaceToken;
  header: ThemeHeaderToken;
  bubble: ThemeBubbleToken;
  typography: ThemeTypeToken;
  /** 0–24 px semantic radius step (renderer maps to approved scale). */
  radiusStep: 0 | 1 | 2 | 3;
  /** 0–3 shadow elevation step. */
  shadowStep: 0 | 1 | 2 | 3;
  launcher: ThemeLauncherToken;
  decoration: ThemeDecorationToken;
  reducedMotionSafe: true;
};

export type KompisThemeRegistryEntryV1 = KompisThemeTokensV1 & {
  labelKey: string;
  welcomeSuggestionKey: string;
};

const hex = (accent: WebsiteKompisAppearanceAccentToken) =>
  WEBSITE_KOMPIS_APPEARANCE_ACCENT_SWATCH[accent];

/**
 * Canonical registry — theme_id is the persistence key.
 * Differentiated tokens are the product value for Design Pack premium.
 */
export const KOMPIS_THEME_CORE_REGISTRY_V1: readonly KompisThemeRegistryEntryV1[] = [
  {
    schemaVersion: KOMPIS_THEME_CORE_CONTRACT_VERSION,
    themeId: "aipify_classic",
    tier: "standard",
    seasonal: false,
    accentToken: "companion_purple",
    accentHex: hex("companion_purple"),
    surface: "canvas_warm",
    header: "solid_accent",
    bubble: "rounded_soft",
    typography: "system_sans",
    radiusStep: 2,
    shadowStep: 1,
    launcher: "circle_accent",
    decoration: "none",
    reducedMotionSafe: true,
    labelKey: "aipifyClassic",
    welcomeSuggestionKey: "themeWelcomeClassic",
  },
  {
    schemaVersion: KOMPIS_THEME_CORE_CONTRACT_VERSION,
    themeId: "nordic_light",
    tier: "standard",
    seasonal: false,
    accentToken: "slate",
    accentHex: hex("slate"),
    surface: "canvas_cool",
    header: "solid_accent",
    bubble: "rounded_soft",
    typography: "system_sans",
    radiusStep: 2,
    shadowStep: 1,
    launcher: "circle_ring",
    decoration: "none",
    reducedMotionSafe: true,
    labelKey: "nordicLight",
    welcomeSuggestionKey: "themeWelcomeNordic",
  },
  {
    schemaVersion: KOMPIS_THEME_CORE_CONTRACT_VERSION,
    themeId: "ocean_blue",
    tier: "standard",
    seasonal: false,
    accentToken: "soft_indigo",
    accentHex: hex("soft_indigo"),
    surface: "canvas_cool",
    header: "soft_gradient",
    bubble: "rounded_pill",
    typography: "system_sans",
    radiusStep: 3,
    shadowStep: 1,
    launcher: "circle_accent",
    decoration: "none",
    reducedMotionSafe: true,
    labelKey: "oceanBlue",
    welcomeSuggestionKey: "themeWelcomeOcean",
  },
  {
    schemaVersion: KOMPIS_THEME_CORE_CONTRACT_VERSION,
    themeId: "midnight_glass",
    tier: "premium",
    seasonal: false,
    accentToken: "slate",
    accentHex: hex("slate"),
    surface: "canvas_dark",
    header: "glass_dark",
    bubble: "square_soft",
    typography: "display_soft",
    radiusStep: 1,
    shadowStep: 3,
    launcher: "rounded_square",
    decoration: "none",
    reducedMotionSafe: true,
    labelKey: "midnightGlass",
    welcomeSuggestionKey: "themeWelcomeMidnight",
  },
  {
    schemaVersion: KOMPIS_THEME_CORE_CONTRACT_VERSION,
    themeId: "executive",
    tier: "premium",
    seasonal: false,
    accentToken: "companion_purple",
    accentHex: hex("companion_purple"),
    surface: "canvas_warm",
    header: "solid_accent",
    bubble: "square_soft",
    typography: "executive_serif",
    radiusStep: 1,
    shadowStep: 2,
    launcher: "circle_ring",
    decoration: "none",
    reducedMotionSafe: true,
    labelKey: "executive",
    welcomeSuggestionKey: "themeWelcomeExecutive",
  },
  {
    schemaVersion: KOMPIS_THEME_CORE_CONTRACT_VERSION,
    themeId: "emerald",
    tier: "premium",
    seasonal: false,
    accentToken: "soft_indigo",
    accentHex: hex("soft_indigo"),
    surface: "canvas_cool",
    header: "soft_gradient",
    bubble: "rounded_pill",
    typography: "display_soft",
    radiusStep: 3,
    shadowStep: 2,
    launcher: "circle_accent",
    decoration: "none",
    reducedMotionSafe: true,
    labelKey: "emerald",
    welcomeSuggestionKey: "themeWelcomeEmerald",
  },
  {
    schemaVersion: KOMPIS_THEME_CORE_CONTRACT_VERSION,
    themeId: "warm_sunset",
    tier: "premium",
    seasonal: false,
    accentToken: "companion_purple",
    accentHex: hex("companion_purple"),
    surface: "canvas_warm",
    header: "soft_gradient",
    bubble: "rounded_soft",
    typography: "display_soft",
    radiusStep: 2,
    shadowStep: 2,
    launcher: "circle_accent",
    decoration: "subtle_sparkle",
    reducedMotionSafe: true,
    labelKey: "warmSunset",
    welcomeSuggestionKey: "themeWelcomeSunset",
  },
  {
    schemaVersion: KOMPIS_THEME_CORE_CONTRACT_VERSION,
    themeId: "christmas",
    tier: "premium",
    seasonal: true,
    accentToken: "companion_purple",
    accentHex: hex("companion_purple"),
    surface: "canvas_festive",
    header: "festive_band",
    bubble: "rounded_soft",
    typography: "display_soft",
    radiusStep: 2,
    shadowStep: 2,
    launcher: "circle_ring",
    decoration: "snow_edge",
    reducedMotionSafe: true,
    labelKey: "christmas",
    welcomeSuggestionKey: "themeWelcomeChristmas",
  },
  {
    schemaVersion: KOMPIS_THEME_CORE_CONTRACT_VERSION,
    themeId: "winter_frost",
    tier: "premium",
    seasonal: true,
    accentToken: "slate",
    accentHex: hex("slate"),
    surface: "canvas_cool",
    header: "glass_dark",
    bubble: "rounded_pill",
    typography: "system_sans",
    radiusStep: 3,
    shadowStep: 1,
    launcher: "circle_ring",
    decoration: "snow_edge",
    reducedMotionSafe: true,
    labelKey: "winterFrost",
    welcomeSuggestionKey: "themeWelcomeWinter",
  },
  {
    schemaVersion: KOMPIS_THEME_CORE_CONTRACT_VERSION,
    themeId: "celebration",
    tier: "premium",
    seasonal: true,
    accentToken: "soft_indigo",
    accentHex: hex("soft_indigo"),
    surface: "canvas_festive",
    header: "festive_band",
    bubble: "rounded_pill",
    typography: "display_soft",
    radiusStep: 3,
    shadowStep: 2,
    launcher: "rounded_square",
    decoration: "celebration_dots",
    reducedMotionSafe: true,
    labelKey: "celebration",
    welcomeSuggestionKey: "themeWelcomeCelebration",
  },
] as const;

const BY_ID = new Map(
  KOMPIS_THEME_CORE_REGISTRY_V1.map((entry) => [entry.themeId, entry] as const),
);

export function getThemeCoreEntry(themeId: string): KompisThemeRegistryEntryV1 | null {
  return BY_ID.get(themeId as DesignStudioThemeId) ?? null;
}

/** Deterministic legacy bridge: accent-only rows → standard theme_id. */
export function mapLegacyAccentToThemeId(
  accentToken: WebsiteKompisAppearanceAccentToken | null | undefined,
): DesignStudioThemeId {
  switch (accentToken) {
    case "slate":
      return "nordic_light";
    case "soft_indigo":
      return "ocean_blue";
    case "companion_purple":
    default:
      return "aipify_classic";
  }
}

export function resolveThemeTokensForPersistence(input: {
  themeId?: string | null;
  accentToken?: WebsiteKompisAppearanceAccentToken | null;
}): KompisThemeTokensV1 {
  const fromId = input.themeId ? getThemeCoreEntry(input.themeId) : null;
  const entry =
    fromId ??
    getThemeCoreEntry(mapLegacyAccentToThemeId(input.accentToken ?? "companion_purple"))!;
  const {
    labelKey: _l,
    welcomeSuggestionKey: _w,
    ...tokens
  } = entry;
  return tokens;
}

/**
 * Save/publish gate — premium requires Design Pack for exact installation.
 * Preview of locked themes is allowed in APP without persist.
 */
export function assertThemePersistAllowed(input: {
  themeId: string;
  entitledInstallIds?: readonly string[] | null;
  selectedInstallId?: string | null;
  hasActiveKompisWeb?: boolean | null;
}):
  | { ok: true; theme: KompisThemeRegistryEntryV1 }
  | { ok: false; reason: "unknown_theme" | "requires_kompis_web" | "premium_requires_design_pack" } {
  const theme = getThemeCoreEntry(input.themeId);
  if (!theme) return { ok: false, reason: "unknown_theme" };
  if (input.hasActiveKompisWeb === false) {
    return { ok: false, reason: "requires_kompis_web" };
  }
  if (theme.tier === "standard") return { ok: true, theme };
  const entitlement = resolveDesignPackEntitlement({
    entitledInstallIds: input.entitledInstallIds,
    selectedInstallId: input.selectedInstallId,
    hasActiveKompisWeb: input.hasActiveKompisWeb,
  });
  if (!canUsePremiumDesignThemes(entitlement)) {
    return { ok: false, reason: "premium_requires_design_pack" };
  }
  return { ok: true, theme };
}

/** Revoke fallback — always a standard theme; never leaves orphan premium tokens. */
export function themeFallbackAfterRevoke(
  currentThemeId: string | null | undefined,
): DesignStudioThemeId {
  const current = currentThemeId ? getThemeCoreEntry(currentThemeId) : null;
  if (current && current.tier === "standard") return current.themeId;
  if (current) return mapLegacyAccentToThemeId(current.accentToken);
  return "aipify_classic";
}

export const KOMPIS_THEME_CORE_AGENT2_HANDOFF = {
  contractVersion: KOMPIS_THEME_CORE_CONTRACT_VERSION,
  registryPath: "lib/kompis-design-pack/theme-core-contract-v1.ts",
  persistenceKey: "theme_id",
  publicDtoSchema: KOMPIS_THEME_PUBLIC_DTO_SCHEMA,
  rules: [
    "Consume KOMPIS_THEME_CORE_REGISTRY_V1 tokens — do not invent parallel accent-only product value",
    "APP preview and future public renderer must share the same token mapping",
    "Map tokens to approved CSS variables / component variants — never accept customer raw CSS",
    "Respect reducedMotionSafe; seasonal decoration is opt-in and never auto-publish",
    "CTA: while purchaseCtaAllowed=false use View Design Pack / See premium themes",
    "Explore deep link: coordinate product highlight on /app/explore with install context",
    "Do not edit Website Kompis Public Chain without named freeze YES",
  ],
  themeIds: DESIGN_STUDIO_THEME_IDS,
  openYesIds: {
    stagingOrgContextSubscriptionsSafe:
      "YES_STAGING_GET_APP_ORGANIZATION_CONTEXT_SUBSCRIPTIONS_SAFE_V1",
    stagingAppearanceOrgContextFixture:
      "YES_STAGING_DESIGN_PACK_APPEARANCE_ORG_CONTEXT_FIXTURE_V1",
    stagingThemeCoreSql: "YES_STAGING_DESIGN_PACK_THEME_CORE_V1_SQL",
    stagingThemeCoreRpcs: "YES_STAGING_DESIGN_PACK_THEME_CORE_V1_RPCS",
    productionThemeCoreSql: "YES_PRODUCTION_DESIGN_PACK_THEME_CORE_V1_SQL",
    productionThemeCoreRpcs: "YES_PRODUCTION_DESIGN_PACK_THEME_CORE_V1_RPCS",
    publicChainThemeRuntime: "YES_WEBSITE_KOMPIS_PUBLIC_CHAIN_THEME_RUNTIME_V1",
  },
} as const;

/** Theme-by-theme actual difference matrix vs legacy accent-only SoR. */
export function themeDifferenceMatrix(): Array<{
  themeId: DesignStudioThemeId;
  tier: "standard" | "premium";
  shippedToday: "accent_only_bridge";
  contractDifferentiates: string[];
}> {
  return KOMPIS_THEME_CORE_REGISTRY_V1.map((t) => ({
    themeId: t.themeId,
    tier: t.tier,
    shippedToday: "accent_only_bridge" as const,
    contractDifferentiates: [
      `surface=${t.surface}`,
      `header=${t.header}`,
      `bubble=${t.bubble}`,
      `typography=${t.typography}`,
      `radiusStep=${t.radiusStep}`,
      `shadowStep=${t.shadowStep}`,
      `launcher=${t.launcher}`,
      `decoration=${t.decoration}`,
      `accent=${t.accentToken}`,
    ],
  }));
}
