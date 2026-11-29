/**
 * Shared banner format contract for Platform Admin + Seller panels.
 * Panels must not maintain separate format arrays.
 */

export type MarketingBannerFormatKind = "recommended" | "alternate" | "custom";

export type MarketingBannerFormatPreset = {
  id: string;
  width: number;
  height: number;
  kind: Exclude<MarketingBannerFormatKind, "custom">;
  /** Stable i18n key under platform.marketingMaterials.formats.* */
  usageKey: string;
  channelHintKey: string;
};

/** Recommended presets shown first in seller/admin format pickers. */
export const MARKETING_BANNER_RECOMMENDED_PRESETS = [
  {
    id: "1200x628",
    width: 1200,
    height: 628,
    kind: "recommended",
    usageKey: "webRecommended",
    channelHintKey: "web",
  },
  {
    id: "1080x1080",
    width: 1080,
    height: 1080,
    kind: "recommended",
    usageKey: "squareSocial",
    channelHintKey: "social",
  },
  {
    id: "1080x1350",
    width: 1080,
    height: 1350,
    kind: "recommended",
    usageKey: "portraitFeed",
    channelHintKey: "feed",
  },
  {
    id: "1080x1920",
    width: 1080,
    height: 1920,
    kind: "recommended",
    usageKey: "storiesReels",
    channelHintKey: "mobile",
  },
  {
    id: "1920x1080",
    width: 1920,
    height: 1080,
    kind: "recommended",
    usageKey: "widescreenPresentation",
    channelHintKey: "presentation",
  },
] as const satisfies readonly MarketingBannerFormatPreset[];

/** Alternate presets — optional; never required for a pack. */
export const MARKETING_BANNER_ALTERNATE_PRESETS = [
  {
    id: "1500x500",
    width: 1500,
    height: 500,
    kind: "alternate",
    usageKey: "wideHeader",
    channelHintKey: "web",
  },
  {
    id: "728x90",
    width: 728,
    height: 90,
    kind: "alternate",
    usageKey: "leaderboard",
    channelHintKey: "web",
  },
  {
    id: "300x250",
    width: 300,
    height: 250,
    kind: "alternate",
    usageKey: "mediumRectangle",
    channelHintKey: "web",
  },
  {
    id: "300x600",
    width: 300,
    height: 600,
    kind: "alternate",
    usageKey: "halfPage",
    channelHintKey: "web",
  },
] as const satisfies readonly MarketingBannerFormatPreset[];

export const MARKETING_BANNER_ALL_PRESETS = [
  ...MARKETING_BANNER_RECOMMENDED_PRESETS,
  ...MARKETING_BANNER_ALTERNATE_PRESETS,
] as const;

export type MarketingBannerFormatMatch = {
  presetId: string | null;
  kind: MarketingBannerFormatKind;
  width: number;
  height: number;
  ratioLabel: string;
  matchesPreset: boolean;
  label: string;
};

export function formatBannerDimensionsLabel(width: number, height: number): string {
  return `${width} × ${height} px`;
}

export function formatBannerRatioLabel(width: number, height: number): string {
  const g = gcd(width, height);
  return `${width / g}:${height / g}`;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function findBannerFormatPreset(
  width: number,
  height: number,
): (typeof MARKETING_BANNER_ALL_PRESETS)[number] | null {
  return (
    MARKETING_BANNER_ALL_PRESETS.find((p) => p.width === width && p.height === height) ?? null
  );
}

export function matchBannerFormat(width: number, height: number): MarketingBannerFormatMatch {
  const preset = findBannerFormatPreset(width, height);
  return {
    presetId: preset?.id ?? null,
    kind: preset?.kind ?? "custom",
    width,
    height,
    ratioLabel: formatBannerRatioLabel(width, height),
    matchesPreset: Boolean(preset),
    label: formatBannerDimensionsLabel(width, height),
  };
}

/** Parse "1200x628", "1200×628", or "1200 x 628 px". */
export function parseBannerDimensions(
  value: string | null | undefined,
): { width: number; height: number } | null {
  if (!value) return null;
  const m = value.trim().match(/^(\d+)\s*[x×]\s*(\d+)/i);
  if (!m) return null;
  const width = Number(m[1]);
  const height = Number(m[2]);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    return null;
  }
  return { width, height };
}

export function validateBannerDimensionsAgainstPreset(input: {
  width: number;
  height: number;
  presetId: string | null | undefined;
}): { ok: true; match: MarketingBannerFormatMatch } | { ok: false; match: MarketingBannerFormatMatch; reason: "dimension_mismatch" | "unknown_preset" } {
  const match = matchBannerFormat(input.width, input.height);
  if (!input.presetId || input.presetId === "custom") {
    return { ok: true, match: { ...match, kind: match.presetId ? match.kind : "custom" } };
  }
  const preset = MARKETING_BANNER_ALL_PRESETS.find((p) => p.id === input.presetId);
  if (!preset) {
    return { ok: false, match, reason: "unknown_preset" };
  }
  if (preset.width !== input.width || preset.height !== input.height) {
    return {
      ok: false,
      match: { ...match, presetId: preset.id, kind: preset.kind, matchesPreset: false },
      reason: "dimension_mismatch",
    };
  }
  return { ok: true, match: { ...match, presetId: preset.id, kind: preset.kind, matchesPreset: true } };
}
