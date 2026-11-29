/**
 * Safe referral HTML snippet generator for seller materials.
 * Never invents referral codes; never embeds private signed URLs as permanent img src.
 */

import {
  MARKETING_MATERIALS_PUBLIC_EMBED_ACTIVATED,
  type MarketingMaterialsPublicEmbedStatus,
  resolveMarketingMaterialsPublicEmbedStatus,
} from "./embed-delivery";

const ALLOWED_IMG_HOST_SUFFIXES = [
  ".aipify.ai",
  ".supabase.co",
] as const;

export type MarketingReferralHtmlInput = {
  /** Absolute or site-relative personal sales link from Core resolver — required. */
  personalSalesHref: string;
  /** Public embed image URL only when delivery status allows; otherwise omit. */
  imageSrc: string | null;
  alt: string;
  width?: number | null;
  height?: number | null;
  borderRadiusPx?: number;
};

export type MarketingReferralHtmlResult =
  | {
      ok: true;
      html: string;
      embedStatus: MarketingMaterialsPublicEmbedStatus;
      imageIncluded: boolean;
    }
  | {
      ok: false;
      reason:
        | "missing_personal_link"
        | "unsafe_personal_link"
        | "unsafe_image_src"
        | "embed_disabled";
      embedStatus: MarketingMaterialsPublicEmbedStatus;
    };

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function isSafeMarketingHttpsUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return false;
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//") && !trimmed.includes("\\");
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") return false;
    if (url.username || url.password) return false;
    return true;
  } catch {
    return false;
  }
}

export function isAllowlistedMarketingImageUrl(value: string): boolean {
  if (!isSafeMarketingHttpsUrl(value)) return false;
  if (value.startsWith("/")) return false;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (host === "aipify.ai" || host === "cdn.aipify.ai" || host === "www.aipify.ai") {
      return true;
    }
    return ALLOWED_IMG_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

/** Reject Supabase signed URLs (query token) as permanent embed sources. */
export function looksLikePrivateSignedUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.searchParams.has("token")) return true;
    if (url.pathname.includes("/storage/v1/object/sign/")) return true;
    return false;
  } catch {
    return false;
  }
}

export function buildMarketingReferralHtml(
  input: MarketingReferralHtmlInput,
): MarketingReferralHtmlResult {
  const embedStatus = resolveMarketingMaterialsPublicEmbedStatus();
  const href = input.personalSalesHref?.trim() ?? "";
  if (!href) {
    return { ok: false, reason: "missing_personal_link", embedStatus };
  }
  if (!isSafeMarketingHttpsUrl(href) && !href.startsWith("/")) {
    return { ok: false, reason: "unsafe_personal_link", embedStatus };
  }
  if (href.startsWith("/") && !isSafeMarketingHttpsUrl(href)) {
    // relative path already validated in isSafeMarketingHttpsUrl branch for /
  }

  const wantsImage = Boolean(input.imageSrc?.trim());
  if (wantsImage && !MARKETING_MATERIALS_PUBLIC_EMBED_ACTIVATED) {
    return { ok: false, reason: "embed_disabled", embedStatus };
  }

  let imageIncluded = false;
  let imgBlock = "";
  if (wantsImage && input.imageSrc) {
    const src = input.imageSrc.trim();
    if (looksLikePrivateSignedUrl(src) || !isAllowlistedMarketingImageUrl(src)) {
      return { ok: false, reason: "unsafe_image_src", embedStatus };
    }
    const width = input.width && input.width > 0 ? ` width="${Math.round(input.width)}"` : "";
    const height = input.height && input.height > 0 ? ` height="${Math.round(input.height)}"` : "";
    const radius = Number.isFinite(input.borderRadiusPx) ? Number(input.borderRadiusPx) : 12;
    imgBlock = `<img src="${escapeHtmlAttr(src)}" alt="${escapeHtmlAttr(input.alt || "Aipify")}"${width}${height} style="width:100%;height:auto;border-radius:${radius}px;" />`;
    imageIncluded = true;
  }

  const rel = 'rel="sponsored noopener noreferrer"';
  const html = imageIncluded
    ? `<a href="${escapeHtmlAttr(href)}" target="_blank" ${rel}>\n  ${imgBlock}\n</a>`
    : `<a href="${escapeHtmlAttr(href)}" target="_blank" ${rel}>${escapeHtmlAttr(input.alt || "Aipify")}</a>`;

  return { ok: true, html, embedStatus, imageIncluded };
}
