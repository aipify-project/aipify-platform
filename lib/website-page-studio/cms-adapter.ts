/**
 * Map Page Studio V2 documents into Website CMS content/SEO shapes.
 * Does not call publish RPCs — prepares CMS-compatible payloads only.
 */

import type { WebsiteCmsBlockType } from "@/lib/website-cms/schema";
import { validateWebsiteCmsContentInput } from "@/lib/website-cms/schema";
import { projectWebsitePageBrandTokens } from "./design-tokens";
import { validateWebsitePageMediaForTenant } from "./media";
import type { WebsitePageDocument, WebsitePageLocaleVariant } from "./types";

export type WebsiteCmsContentBlock = {
  type: WebsiteCmsBlockType;
  text?: string;
  altText?: string;
  href?: string;
};

export type WebsitePageCmsDraftPayload = {
  path: string;
  locale: string;
  title: string;
  content: {
    blocks: WebsiteCmsContentBlock[];
    sections: WebsitePageDocument["sections"];
    designTokens: ReturnType<typeof projectWebsitePageBrandTokens>;
    media: WebsitePageDocument["media"];
    aipifyFooterRequired: true;
  };
  seo: {
    title: string;
    metaDescription: string;
    canonicalPath: string;
    noindex: boolean;
  };
};

export type WebsitePageCmsAdapterResult =
  | { ok: true; drafts: WebsitePageCmsDraftPayload[] }
  | { ok: false; errorCode: string; detail: string };

function blocksForLocale(
  variant: WebsitePageLocaleVariant,
  document: WebsitePageDocument,
): WebsiteCmsContentBlock[] {
  const blocks: WebsiteCmsContentBlock[] = [];
  if (variant.headline) {
    blocks.push({ type: "heading", text: variant.headline });
  }
  if (variant.intro) {
    blocks.push({ type: "paragraph", text: variant.intro });
  }
  if (variant.bodyText) {
    blocks.push({ type: "paragraph", text: variant.bodyText });
  }
  for (const media of document.media) {
    blocks.push({ type: "image", altText: media.altText, href: media.srcPath });
  }
  if (variant.ctaLabel) {
    blocks.push({ type: "cta", text: variant.ctaLabel, href: document.path });
  }
  return blocks;
}

/**
 * Build CMS-compatible draft payloads per locale from a sanitized Page Studio document.
 * Live candidate/publish remains YES-gated via Website CMS RPCs.
 */
export function adaptWebsitePageDocumentToCmsDrafts(
  document: WebsitePageDocument,
): WebsitePageCmsAdapterResult {
  const mediaCheck = validateWebsitePageMediaForTenant({
    organizationId: document.organizationId,
    media: document.media,
  });
  if (!mediaCheck.ok) {
    return {
      ok: false,
      errorCode: mediaCheck.errorCode,
      detail: mediaCheck.detail,
    };
  }

  const designTokens = projectWebsitePageBrandTokens(document.design);
  const drafts: WebsitePageCmsDraftPayload[] = [];

  for (const variant of document.locales) {
    const contentScan = validateWebsiteCmsContentInput({
      title: variant.seo.title || variant.headline,
      text: `${variant.intro}\n${variant.bodyText}\n${variant.ctaLabel}`,
      metaDescription: variant.seo.metaDescription,
      canonicalUrl: variant.seo.canonicalPath,
      altText: document.media.map((m) => m.altText).join(" "),
    });
    if (!contentScan.ok) {
      return {
        ok: false,
        errorCode: contentScan.errorCode,
        detail: contentScan.detail,
      };
    }

    drafts.push({
      path: document.path,
      locale: variant.locale,
      title: variant.seo.title || variant.headline || document.path,
      content: {
        blocks: blocksForLocale(variant, document),
        sections: document.sections,
        designTokens,
        media: mediaCheck.media,
        aipifyFooterRequired: true,
      },
      seo: {
        title: variant.seo.title || variant.headline,
        metaDescription: variant.seo.metaDescription,
        canonicalPath: variant.seo.canonicalPath || document.path,
        noindex: variant.seo.noindex,
      },
    });
  }

  if (drafts.length === 0) {
    return {
      ok: false,
      errorCode: "locale_required",
      detail: "At least one locale variant is required.",
    };
  }

  return { ok: true, drafts };
}
