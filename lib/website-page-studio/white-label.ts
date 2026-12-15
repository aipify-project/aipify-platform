/**
 * White-label rules for recruitment / sales pages in Page Studio.
 * Editable branding + locked Aipify footer. Seller attribution preserved.
 */

import type { PageStudioDesignSettings } from "@/lib/sales-partner-commercial-product/page-studio-design";
import { sanitizePageStudioDesign } from "@/lib/sales-partner-commercial-product/page-studio-design";
import type { WebsitePageDocument } from "./types";
import { sanitizeWebsitePageDocument } from "./schema";
import {
  isPageStudioCapabilityActive,
  type PageStudioEntitlementSnapshot,
} from "./entitlements";

export type WhiteLabelRecruitmentBranding = {
  companyLogoPath: string | null;
  programName: string;
  design: PageStudioDesignSettings;
  socialChannels: readonly string[];
  sellerAttributionId: string | null;
  statisticsEnabled: boolean;
  aipifyFooterLocked: true;
};

export function assertAipifyFooterLocked(
  document: WebsitePageDocument,
): { ok: true } | { ok: false; errorCode: "footer_must_remain" } {
  if (document.aipifyFooterRequired !== true) {
    return { ok: false, errorCode: "footer_must_remain" };
  }
  const footer = document.sections.find((s) => s.id === "footer");
  if (!footer || footer.visible !== true) {
    return { ok: false, errorCode: "footer_must_remain" };
  }
  return { ok: true };
}

export function applyWhiteLabelRecruitmentBranding(input: {
  document: WebsitePageDocument;
  entitlements: PageStudioEntitlementSnapshot;
  branding: Partial<WhiteLabelRecruitmentBranding> & {
    programName?: string;
    design?: Partial<PageStudioDesignSettings> | null;
  };
}):
  | { ok: true; document: WebsitePageDocument; branding: WhiteLabelRecruitmentBranding }
  | { ok: false; errorCode: string } {
  if (!isPageStudioCapabilityActive(input.entitlements, "white_label_recruitment")) {
    return { ok: false, errorCode: "white_label_entitlement_required" };
  }
  if (input.document.kind !== "recruitment") {
    return { ok: false, errorCode: "recruitment_kind_required" };
  }

  const design = sanitizePageStudioDesign({
    ...input.document.design,
    ...(input.branding.design ?? {}),
  });
  const programName = (input.branding.programName ?? "").trim().slice(0, 120);
  const socialChannels = Array.isArray(input.branding.socialChannels)
    ? input.branding.socialChannels
        .filter((c): c is string => typeof c === "string")
        .map((c) => c.trim())
        .filter(Boolean)
        .slice(0, 12)
    : [];

  const branding: WhiteLabelRecruitmentBranding = {
    companyLogoPath:
      typeof input.branding.companyLogoPath === "string" &&
      input.branding.companyLogoPath.startsWith("/")
        ? input.branding.companyLogoPath
        : null,
    programName,
    design,
    socialChannels,
    sellerAttributionId:
      typeof input.branding.sellerAttributionId === "string" &&
      input.branding.sellerAttributionId.trim()
        ? input.branding.sellerAttributionId.trim().slice(0, 120)
        : null,
    statisticsEnabled: input.branding.statisticsEnabled === true,
    aipifyFooterLocked: true,
  };

  const sanitized = sanitizeWebsitePageDocument({
    ...input.document,
    design,
    aipifyFooterRequired: true,
    locales: input.document.locales.map((variant, index) =>
      index === 0 && programName
        ? {
            ...variant,
            headline: programName.slice(0, 200),
            seo: {
              ...variant.seo,
              title: programName.slice(0, 120),
              noindex: true,
            },
          }
        : variant,
    ),
    media: branding.companyLogoPath
      ? [
          {
            assetId: "white_label_logo",
            srcPath: branding.companyLogoPath,
            altText: programName || "Company logo",
          },
          ...input.document.media.filter((m) => m.assetId !== "white_label_logo"),
        ].slice(0, 40)
      : input.document.media,
  });
  if (!sanitized.ok) {
    return { ok: false, errorCode: sanitized.errorCode };
  }

  const footerCheck = assertAipifyFooterLocked(sanitized.document);
  if (!footerCheck.ok) return footerCheck;

  return { ok: true, document: sanitized.document, branding };
}
