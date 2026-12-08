/**
 * Shared theme_core_v1 → approved CSS variable / style projection.
 * Feature owner: CUSTOMER APP (Agent 1 Core SoR · Agent 2 consumes same mapping).
 * Outside Website Kompis Public Chain freeze — public widget bind needs named YES.
 *
 * Never accepts arbitrary customer CSS. Enum tokens only.
 */

import type { CSSProperties } from "react";
import {
  getThemeCoreEntry,
  resolveThemeTokensForPersistence,
  type KompisThemeTokensV1,
  type ThemeBubbleToken,
  type ThemeDecorationToken,
  type ThemeHeaderToken,
  type ThemeLauncherToken,
  type ThemeSurfaceToken,
  type ThemeTypeToken,
} from "./theme-core-contract-v1";

const SURFACE_BG: Record<ThemeSurfaceToken, string> = {
  canvas_warm: "#F7F6F3",
  canvas_cool: "#F3F5F8",
  canvas_dark: "#1E1B2E",
  canvas_festive: "#F8F1EC",
};

const HEADER_STYLE: Record<ThemeHeaderToken, { background: string; useAccent: boolean }> = {
  solid_accent: { background: "var(--kompis-theme-accent)", useAccent: true },
  soft_gradient: {
    background: "linear-gradient(135deg, var(--kompis-theme-accent), color-mix(in srgb, var(--kompis-theme-accent) 55%, white))",
    useAccent: false,
  },
  glass_dark: {
    background: "color-mix(in srgb, #0f172a 78%, var(--kompis-theme-accent))",
    useAccent: false,
  },
  festive_band: {
    background: "linear-gradient(90deg, var(--kompis-theme-accent), color-mix(in srgb, var(--kompis-theme-accent) 40%, #fbbf24))",
    useAccent: false,
  },
};

const BUBBLE_RADIUS: Record<ThemeBubbleToken, string> = {
  rounded_soft: "12px",
  rounded_pill: "999px",
  square_soft: "6px",
};

const TYPE_STACK: Record<ThemeTypeToken, string> = {
  system_sans: "ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif",
  display_soft: "ui-rounded, ui-sans-serif, system-ui, sans-serif",
  executive_serif: "ui-serif, Georgia, Cambria, Times New Roman, serif",
};

const LAUNCHER_RADIUS: Record<ThemeLauncherToken, string> = {
  circle_accent: "999px",
  circle_ring: "999px",
  rounded_square: "14px",
};

const DECORATION_HINT: Record<ThemeDecorationToken, string> = {
  none: "none",
  subtle_sparkle: "sparkle",
  snow_edge: "snow",
  celebration_dots: "dots",
};

const RADIUS_PX = [0, 6, 12, 18] as const;
const SHADOW = [
  "none",
  "0 1px 2px rgba(15, 23, 42, 0.08)",
  "0 4px 12px rgba(15, 23, 42, 0.12)",
  "0 10px 28px rgba(15, 23, 42, 0.18)",
] as const;

export type KompisThemeCssProjectionV1 = {
  contractVersion: "theme_core_v1";
  themeId: string;
  cssVars: Record<string, string>;
  panelStyle: CSSProperties;
  headerStyle: CSSProperties;
  visitorBubbleStyle: CSSProperties;
  replyBubbleStyle: CSSProperties;
  launcherStyle: CSSProperties;
  reducedMotionSafe: true;
  decorationHint: string;
  textOnDark: boolean;
};

export function projectThemeTokensToCss(tokens: KompisThemeTokensV1): KompisThemeCssProjectionV1 {
  const surface = SURFACE_BG[tokens.surface];
  const header = HEADER_STYLE[tokens.header];
  const bubbleRadius = BUBBLE_RADIUS[tokens.bubble];
  const fontFamily = TYPE_STACK[tokens.typography];
  const launcherRadius = LAUNCHER_RADIUS[tokens.launcher];
  const radiusPx = RADIUS_PX[tokens.radiusStep] ?? 12;
  const boxShadow = SHADOW[tokens.shadowStep] ?? SHADOW[1];
  const textOnDark = tokens.surface === "canvas_dark";

  const cssVars: Record<string, string> = {
    "--kompis-theme-accent": tokens.accentHex,
    "--kompis-theme-surface": surface,
    "--kompis-theme-font": fontFamily,
    "--kompis-theme-radius": `${radiusPx}px`,
    "--kompis-theme-bubble-radius": bubbleRadius,
    "--kompis-theme-launcher-radius": launcherRadius,
    "--kompis-theme-shadow": boxShadow,
    "--kompis-theme-decoration": DECORATION_HINT[tokens.decoration],
  };

  return {
    contractVersion: "theme_core_v1",
    themeId: tokens.themeId,
    cssVars,
    panelStyle: {
      backgroundColor: surface,
      fontFamily,
      borderRadius: radiusPx,
      boxShadow,
      color: textOnDark ? "#F8FAFC" : "#0F172A",
    },
    headerStyle: {
      background: header.useAccent ? tokens.accentHex : header.background,
      color: "#FFFFFF",
      fontFamily,
    },
    visitorBubbleStyle: {
      borderRadius: bubbleRadius,
      backgroundColor: textOnDark ? "rgba(248,250,252,0.12)" : "#F1F5F9",
      color: textOnDark ? "#F8FAFC" : "#0F172A",
    },
    replyBubbleStyle: {
      borderRadius: bubbleRadius,
      backgroundColor: tokens.accentHex,
      color: "#FFFFFF",
    },
    launcherStyle: {
      backgroundColor: tokens.accentHex,
      borderRadius: launcherRadius,
      boxShadow,
      boxSizing: "border-box",
      border:
        tokens.launcher === "circle_ring"
          ? "2px solid color-mix(in srgb, white 70%, transparent)"
          : undefined,
    },
    reducedMotionSafe: true,
    decorationHint: DECORATION_HINT[tokens.decoration],
    textOnDark,
  };
}

export function projectThemeIdToCss(themeId: string): KompisThemeCssProjectionV1 | null {
  const entry = getThemeCoreEntry(themeId);
  if (!entry) return null;
  const { labelKey: _l, welcomeSuggestionKey: _w, ...tokens } = entry;
  return projectThemeTokensToCss(tokens);
}

export function projectAppearancePreviewToCss(input: {
  themeId?: string | null;
  accentToken?: string | null;
}): KompisThemeCssProjectionV1 {
  const tokens = resolveThemeTokensForPersistence({
    themeId: input.themeId,
    accentToken: input.accentToken as "companion_purple" | "soft_indigo" | "slate" | null,
  });
  return projectThemeTokensToCss(tokens);
}

/** Agent 2 + future public renderer must share this mapping table. */
export const KOMPIS_THEME_TOKEN_CSS_AGENT2_HANDOFF = {
  path: "lib/kompis-design-pack/theme-token-css-v1.ts",
  contractVersion: "theme_core_v1",
  rules: [
    "Use projectThemeTokensToCss / projectThemeIdToCss — do not invent parallel accent-only visuals",
    "APP preview and public widget must share the same CSS variable names",
    "Respect reducedMotionSafe; never auto-apply seasonal decoration",
    "Public widget consumes projectThemeTokensToCss after YES_WEBSITE_KOMPIS_PUBLIC_CHAIN_THEME_RUNTIME_V1",
  ],
} as const;
