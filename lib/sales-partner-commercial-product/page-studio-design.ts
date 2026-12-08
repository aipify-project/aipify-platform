/**
 * Page Studio V1 design model for merchant recruitment landings.
 * Persists inside existing locale_versions jsonb under reserved key `_studio`
 * — no new SQL required for Phase A branding.
 */

import type { PageStudioSectionState } from "./page-studio-sections";
import { sanitizePageStudioSections } from "./page-studio-sections";

export const PAGE_STUDIO_LOCALE_VERSIONS_KEY = "_studio" as const;

export type PageStudioLogoPlacement = "left" | "center" | "right";
export type PageStudioTemplateId =
  | "corporate"
  | "modern"
  | "luxury"
  | "nordic"
  | "commerce"
  | "creative";

export type PageStudioDesignSettings = {
  templateId: PageStudioTemplateId;
  heroBackground: string;
  heroText: string;
  accentColor: string;
  ctaBackground: string;
  ctaText: string;
  logoPlacement: PageStudioLogoPlacement;
  borderRadius: "soft" | "sharp";
};

export type PageStudioTemplateDefinition = {
  id: PageStudioTemplateId;
  /** Design reference palette — renderer enforces readable contrast. */
  heroBackground: string;
  accentColor: string;
  heroText: string;
  ctaBackground: string;
  ctaText: string;
};

/** Original Page Studio V1 template references (verbatim design authority). */
export const PAGE_STUDIO_TEMPLATES: readonly PageStudioTemplateDefinition[] = [
  {
    id: "corporate",
    heroBackground: "#19334b",
    accentColor: "#356584",
    heroText: "#ffffff",
    ctaBackground: "#356584",
    ctaText: "#ffffff",
  },
  {
    id: "modern",
    heroBackground: "#7252de",
    accentColor: "#c6b7f1",
    heroText: "#ffffff",
    ctaBackground: "#7252de",
    ctaText: "#ffffff",
  },
  {
    id: "luxury",
    heroBackground: "#171717",
    accentColor: "#b59b62",
    heroText: "#e7cf95",
    ctaBackground: "#b59b62",
    ctaText: "#171717",
  },
  {
    id: "nordic",
    heroBackground: "#e8f0ed",
    accentColor: "#487769",
    heroText: "#141925",
    ctaBackground: "#487769",
    ctaText: "#ffffff",
  },
  {
    id: "commerce",
    heroBackground: "#175b49",
    accentColor: "#7bb8a0",
    heroText: "#ffffff",
    ctaBackground: "#7bb8a0",
    ctaText: "#141925",
  },
  {
    id: "creative",
    heroBackground: "#ad546f",
    accentColor: "#f2c1aa",
    heroText: "#ffffff",
    ctaBackground: "#f2c1aa",
    ctaText: "#141925",
  },
] as const;

const TEMPLATE_BY_ID = Object.fromEntries(
  PAGE_STUDIO_TEMPLATES.map((t) => [t.id, t]),
) as Record<PageStudioTemplateId, PageStudioTemplateDefinition>;

const HEX_RE = /^#([0-9a-fA-F]{6})$/;

export function defaultPageStudioDesign(): PageStudioDesignSettings {
  const modern = TEMPLATE_BY_ID.modern;
  return {
    templateId: "modern",
    heroBackground: modern.heroBackground,
    heroText: modern.heroText,
    accentColor: modern.accentColor,
    ctaBackground: modern.ctaBackground,
    ctaText: modern.ctaText,
    logoPlacement: "center",
    borderRadius: "soft",
  };
}

export function isPageStudioTemplateId(value: unknown): value is PageStudioTemplateId {
  return (
    value === "corporate" ||
    value === "modern" ||
    value === "luxury" ||
    value === "nordic" ||
    value === "commerce" ||
    value === "creative"
  );
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return HEX_RE.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

export function applyPageStudioTemplate(
  templateId: PageStudioTemplateId,
  previous?: Partial<PageStudioDesignSettings> | null,
): PageStudioDesignSettings {
  const template = TEMPLATE_BY_ID[templateId];
  const base = defaultPageStudioDesign();
  return {
    ...base,
    ...previous,
    templateId,
    heroBackground: template.heroBackground,
    heroText: template.heroText,
    accentColor: template.accentColor,
    ctaBackground: template.ctaBackground,
    ctaText: template.ctaText,
    logoPlacement:
      previous?.logoPlacement === "left" ||
      previous?.logoPlacement === "center" ||
      previous?.logoPlacement === "right"
        ? previous.logoPlacement
        : base.logoPlacement,
    borderRadius: previous?.borderRadius === "sharp" ? "sharp" : "soft",
  };
}

export function sanitizePageStudioDesign(
  input: unknown,
): PageStudioDesignSettings {
  const fallback = defaultPageStudioDesign();
  if (!input || typeof input !== "object") return fallback;
  const raw = input as Record<string, unknown>;
  const templateId = isPageStudioTemplateId(raw.templateId)
    ? raw.templateId
    : fallback.templateId;
  return {
    templateId,
    heroBackground: sanitizeHexColor(raw.heroBackground, fallback.heroBackground),
    heroText: sanitizeHexColor(raw.heroText, fallback.heroText),
    accentColor: sanitizeHexColor(raw.accentColor, fallback.accentColor),
    ctaBackground: sanitizeHexColor(raw.ctaBackground, fallback.ctaBackground),
    ctaText: sanitizeHexColor(raw.ctaText, fallback.ctaText),
    logoPlacement:
      raw.logoPlacement === "left" ||
      raw.logoPlacement === "center" ||
      raw.logoPlacement === "right"
        ? raw.logoPlacement
        : fallback.logoPlacement,
    borderRadius: raw.borderRadius === "sharp" ? "sharp" : "soft",
  };
}

/** Relative luminance for WCAG-style contrast checks (sRGB). */
function relativeLuminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const lin = [r, g, b].map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * lin[0]! + 0.7152 * lin[1]! + 0.0722 * lin[2]!;
}

export function contrastRatio(foreground: string, background: string): number {
  const fg = sanitizeHexColor(foreground, "#000000");
  const bg = sanitizeHexColor(background, "#ffffff");
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Prefer white or near-black text when merchant picks a low-contrast hero text. */
export function ensureReadableHeroText(
  heroBackground: string,
  heroText: string,
): string {
  const bg = sanitizeHexColor(heroBackground, "#7252de");
  const text = sanitizeHexColor(heroText, "#ffffff");
  if (contrastRatio(text, bg) >= 4.5) return text;
  return contrastRatio("#ffffff", bg) >= contrastRatio("#141925", bg)
    ? "#ffffff"
    : "#141925";
}

export function extractPageStudioDesignFromLocaleVersions(
  localeVersions: unknown,
): PageStudioDesignSettings {
  if (!localeVersions || typeof localeVersions !== "object") {
    return defaultPageStudioDesign();
  }
  const studio = (localeVersions as Record<string, unknown>)[PAGE_STUDIO_LOCALE_VERSIONS_KEY];
  if (!studio || typeof studio !== "object") return defaultPageStudioDesign();
  const design = (studio as Record<string, unknown>).design;
  return sanitizePageStudioDesign(design);
}

export function extractPageStudioSectionsFromLocaleVersions(
  localeVersions: unknown,
): PageStudioSectionState[] {
  if (!localeVersions || typeof localeVersions !== "object") {
    return sanitizePageStudioSections(null);
  }
  const studio = (localeVersions as Record<string, unknown>)[PAGE_STUDIO_LOCALE_VERSIONS_KEY];
  if (!studio || typeof studio !== "object") return sanitizePageStudioSections(null);
  return sanitizePageStudioSections((studio as Record<string, unknown>).sections);
}

export function embedPageStudioDesignInLocaleVersions(
  localeVersions: Record<string, unknown>,
  design: PageStudioDesignSettings,
  sections?: unknown,
): Record<string, unknown> {
  const sanitized = sanitizePageStudioDesign(design);
  const layout =
    sections === undefined
      ? extractPageStudioSectionsFromLocaleVersions(localeVersions)
      : sanitizePageStudioSections(sections);
  return {
    ...localeVersions,
    [PAGE_STUDIO_LOCALE_VERSIONS_KEY]: {
      design: sanitized,
      sections: layout,
      schema: "page_studio_v1",
    },
  };
}

export function stripPageStudioMetaFromLocaleVersions<T extends Record<string, unknown>>(
  localeVersions: T,
): Omit<T, typeof PAGE_STUDIO_LOCALE_VERSIONS_KEY> {
  const next = { ...localeVersions };
  delete (next as Record<string, unknown>)[PAGE_STUDIO_LOCALE_VERSIONS_KEY];
  return next;
}
