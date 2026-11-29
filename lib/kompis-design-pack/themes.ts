/**
 * Design Studio theme registry — presentation allowlist only.
 * Feature owner: CUSTOMER APP. Core Appearance remains SoR for the three accents.
 * Premium themes require Design Pack entitlement; seasonal themes never auto-publish.
 */

import type { WebsiteKompisAppearanceAccentToken } from "@/lib/website-kompis-appearance/types";

export const KOMPIS_DESIGN_PACK_PRODUCT_KEY = "design_pack" as const;
export const KOMPIS_DESIGN_STUDIO_CAPABILITY_KEY = "kompis_design_studio" as const;

export const DESIGN_PACK_STANDARD_ACCENT_COUNT = 3 as const;

export const DESIGN_STUDIO_THEME_IDS = [
  "aipify_classic",
  "midnight_glass",
  "nordic_light",
  "executive",
  "ocean_blue",
  "emerald",
  "warm_sunset",
  "christmas",
  "winter_frost",
  "celebration",
] as const;

export type DesignStudioThemeId = (typeof DESIGN_STUDIO_THEME_IDS)[number];

/** @deprecated alias — prefer DesignStudioThemeId */
export type DesignPackThemeId = DesignStudioThemeId;

export type DesignStudioThemePreset = {
  id: DesignStudioThemeId;
  /** i18n leaf under customerApp.designPack.themes.* */
  labelKey: string;
  tier: "standard" | "premium";
  /** Maps onto Core appearance accent allowlist — never arbitrary CSS. */
  accentToken: WebsiteKompisAppearanceAccentToken;
  previewHex: string;
  tileFrom: string;
  tileTo: string;
  seasonal: boolean;
  welcomeSuggestionKey: string;
};

export const DESIGN_STUDIO_THEMES: readonly DesignStudioThemePreset[] = [
  {
    id: "aipify_classic",
    labelKey: "aipifyClassic",
    tier: "standard",
    accentToken: "companion_purple",
    previewHex: "#7C3AED",
    tileFrom: "#7C3AED",
    tileTo: "#A78BFA",
    seasonal: false,
    welcomeSuggestionKey: "themeWelcomeClassic",
  },
  {
    id: "nordic_light",
    labelKey: "nordicLight",
    tier: "standard",
    accentToken: "slate",
    previewHex: "#64748B",
    tileFrom: "#64748B",
    tileTo: "#CBD5E1",
    seasonal: false,
    welcomeSuggestionKey: "themeWelcomeNordic",
  },
  {
    id: "ocean_blue",
    labelKey: "oceanBlue",
    tier: "standard",
    accentToken: "soft_indigo",
    previewHex: "#6366F1",
    tileFrom: "#4F46E5",
    tileTo: "#93C5FD",
    seasonal: false,
    welcomeSuggestionKey: "themeWelcomeOcean",
  },
  {
    id: "midnight_glass",
    labelKey: "midnightGlass",
    tier: "premium",
    accentToken: "slate",
    previewHex: "#0F172A",
    tileFrom: "#0F172A",
    tileTo: "#6366F1",
    seasonal: false,
    welcomeSuggestionKey: "themeWelcomeMidnight",
  },
  {
    id: "executive",
    labelKey: "executive",
    tier: "premium",
    accentToken: "companion_purple",
    previewHex: "#4C1D95",
    tileFrom: "#4C1D95",
    tileTo: "#7C3AED",
    seasonal: false,
    welcomeSuggestionKey: "themeWelcomeExecutive",
  },
  {
    id: "emerald",
    labelKey: "emerald",
    tier: "premium",
    accentToken: "soft_indigo",
    previewHex: "#059669",
    tileFrom: "#059669",
    tileTo: "#6366F1",
    seasonal: false,
    welcomeSuggestionKey: "themeWelcomeEmerald",
  },
  {
    id: "warm_sunset",
    labelKey: "warmSunset",
    tier: "premium",
    accentToken: "companion_purple",
    previewHex: "#EA580C",
    tileFrom: "#EA580C",
    tileTo: "#7C3AED",
    seasonal: false,
    welcomeSuggestionKey: "themeWelcomeSunset",
  },
  {
    id: "christmas",
    labelKey: "christmas",
    tier: "premium",
    accentToken: "companion_purple",
    previewHex: "#B91C1C",
    tileFrom: "#166534",
    tileTo: "#B91C1C",
    seasonal: true,
    welcomeSuggestionKey: "themeWelcomeChristmas",
  },
  {
    id: "winter_frost",
    labelKey: "winterFrost",
    tier: "premium",
    accentToken: "slate",
    previewHex: "#38BDF8",
    tileFrom: "#E0F2FE",
    tileTo: "#64748B",
    seasonal: true,
    welcomeSuggestionKey: "themeWelcomeWinter",
  },
  {
    id: "celebration",
    labelKey: "celebration",
    tier: "premium",
    accentToken: "soft_indigo",
    previewHex: "#DB2777",
    tileFrom: "#DB2777",
    tileTo: "#6366F1",
    seasonal: true,
    welcomeSuggestionKey: "themeWelcomeCelebration",
  },
] as const;

/** Legacy alias used by older Design Pack references. */
export const DESIGN_PACK_THEME_IDS = DESIGN_STUDIO_THEME_IDS;
export const DESIGN_PACK_THEMES = DESIGN_STUDIO_THEMES;

export function getDesignStudioTheme(id: string): DesignStudioThemePreset | null {
  return DESIGN_STUDIO_THEMES.find((theme) => theme.id === id) ?? null;
}

export function getDesignPackTheme(id: string): DesignStudioThemePreset | null {
  return getDesignStudioTheme(id);
}

export function isDesignStudioThemeId(value: string): value is DesignStudioThemeId {
  return (DESIGN_STUDIO_THEME_IDS as readonly string[]).includes(value);
}

/** Seasonal themes never auto-publish — customer must choose explicitly. */
export function isSeasonalThemeAutoPublishAllowed(): false {
  return false;
}
