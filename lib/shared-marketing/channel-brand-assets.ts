/**
 * Channel presentation marks for shared marketing tiles.
 * Prefer official brand-kit assets when trademark clearance exists.
 * Current files are TEMPORARY name-safe fallbacks — not official logos.
 * See public/branding/shared-marketing-channels/README.md
 */

import type { SharedMarketingChannelKey } from "./channel-formats";

export const SHARED_MARKETING_CHANNEL_BRAND_SRC: Record<SharedMarketingChannelKey, string> = {
  facebook: "/branding/shared-marketing-channels/facebook-mark.svg",
  instagram: "/branding/shared-marketing-channels/instagram-mark.svg",
  tiktok: "/branding/shared-marketing-channels/tiktok-mark.svg",
  x: "/branding/shared-marketing-channels/x-mark.svg",
  linkedin: "/branding/shared-marketing-channels/linkedin-mark.svg",
  pinterest: "/branding/shared-marketing-channels/pinterest-mark.svg",
  snapchat: "/branding/shared-marketing-channels/snapchat-mark.svg",
  youtube: "/branding/shared-marketing-channels/youtube-mark.svg",
  website: "/branding/shared-marketing-channels/website-mark.svg",
};

export const SHARED_MARKETING_CHANNEL_ASSET_GAP = {
  status: "TEMPORARY_FALLBACK" as const,
  note:
    "Geometric channel marks replace letter placeholders for recognition. Official Meta/TikTok/X/LinkedIn/Pinterest/Snapchat/YouTube brand kits still require trademark clearance. Website uses Aipify globe. Replace files when owner supplies authorized assets. Format selection is not automatic posting or ad-network approval.",
} as const;
