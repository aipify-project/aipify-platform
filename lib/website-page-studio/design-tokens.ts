/**
 * Brand tokens + responsive preview breakpoints for Page Studio V2.
 * Projects existing Page Studio design settings — no parallel design system.
 */

import {
  ensureReadableHeroText,
  type PageStudioDesignSettings,
} from "@/lib/sales-partner-commercial-product/page-studio-design";

export const WEBSITE_PAGE_PREVIEW_BREAKPOINTS = {
  mobile: 390,
  tablet: 768,
  desktop: 1280,
} as const;

export type WebsitePagePreviewBreakpoint =
  keyof typeof WEBSITE_PAGE_PREVIEW_BREAKPOINTS;

export type WebsitePageBrandTokens = {
  templateId: PageStudioDesignSettings["templateId"];
  heroBackground: string;
  heroText: string;
  accentColor: string;
  ctaBackground: string;
  ctaText: string;
  logoPlacement: PageStudioDesignSettings["logoPlacement"];
  borderRadiusPx: number;
  previewWidthsPx: typeof WEBSITE_PAGE_PREVIEW_BREAKPOINTS;
};

export function projectWebsitePageBrandTokens(
  design: PageStudioDesignSettings,
): WebsitePageBrandTokens {
  const heroText = ensureReadableHeroText(design.heroBackground, design.heroText);
  return {
    templateId: design.templateId,
    heroBackground: design.heroBackground,
    heroText,
    accentColor: design.accentColor,
    ctaBackground: design.ctaBackground,
    ctaText: design.ctaText,
    logoPlacement: design.logoPlacement,
    borderRadiusPx: design.borderRadius === "sharp" ? 4 : 16,
    previewWidthsPx: WEBSITE_PAGE_PREVIEW_BREAKPOINTS,
  };
}

export function resolveWebsitePagePreviewWidth(
  breakpoint: WebsitePagePreviewBreakpoint,
): number {
  return WEBSITE_PAGE_PREVIEW_BREAKPOINTS[breakpoint];
}
