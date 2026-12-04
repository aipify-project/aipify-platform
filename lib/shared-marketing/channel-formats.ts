/**
 * Shared marketing channel + banner format registry (Agent 4 Core contract).
 * Format-ready is NOT external ad-network approval. Still image ≠ video.
 * Agent 2 owns UI; Agent 3 owns notification delivery.
 */

import { resolveMerchantStagingGate } from "@/lib/sales-partner-commercial-product/staging-activation-gates";

export const SHARED_MARKETING_WRITES_ACTIVATED = resolveMerchantStagingGate(
  "SHARED_MARKETING_WRITES_ACTIVATED",
  false,
);
export const SHARED_MARKETING_PUBLISH_ACTIVATED = resolveMerchantStagingGate(
  "SHARED_MARKETING_PUBLISH_ACTIVATED",
  false,
);
export const SHARED_MARKETING_STORAGE_ACTIVATED = resolveMerchantStagingGate(
  "SHARED_MARKETING_STORAGE_ACTIVATED",
  false,
);

export const SHARED_MARKETING_PUBLISH_SQL_CANDIDATE =
  "supabase/migrations/candidates/20261204190000_shared_marketing_publish_storage_rpcs_v1.sql" as const;

export type SharedMarketingProgramKind =
  | "tenant_commercial"
  | "growth_partners_csp"
  | "aipify_owned";

export type SharedMarketingMediaKind = "still_image" | "video";

export type SharedMarketingChannelKey =
  | "facebook"
  | "instagram"
  | "tiktok"
  | "x"
  | "linkedin"
  | "pinterest"
  | "snapchat"
  | "youtube"
  | "website";

export type SharedMarketingFormatKey =
  | "img_1200x628"
  | "img_1080x1080"
  | "img_1080x1350"
  | "img_1080x1920"
  | "img_1920x1080"
  | "img_1500x500"
  | "img_728x90"
  | "img_300x250"
  | "img_300x600";

export type SharedMarketingChannelDefinition = {
  key: SharedMarketingChannelKey;
  displayName: string;
  mediaKinds: readonly SharedMarketingMediaKind[];
  /** Aipify never auto-posts; platforms require download/copy/share fallback. */
  supportsDirectPublish: false;
  referralLinkSupported: boolean;
};

export type SharedMarketingFormatDefinition = {
  key: SharedMarketingFormatKey;
  widthPx: number;
  heightPx: number;
  mediaKind: SharedMarketingMediaKind;
  aspectLabel: string;
  recommendedChannels: readonly SharedMarketingChannelKey[];
  /** Sources checked 2026-11-30 — recommendations only, not network approval. */
  verifiedAgainst: string;
};

export const SHARED_MARKETING_CHANNELS: readonly SharedMarketingChannelDefinition[] = [
  {
    key: "facebook",
    displayName: "Facebook",
    mediaKinds: ["still_image", "video"],
    supportsDirectPublish: false,
    referralLinkSupported: true,
  },
  {
    key: "instagram",
    displayName: "Instagram",
    mediaKinds: ["still_image", "video"],
    supportsDirectPublish: false,
    referralLinkSupported: true,
  },
  {
    key: "tiktok",
    displayName: "TikTok",
    mediaKinds: ["still_image", "video"],
    supportsDirectPublish: false,
    referralLinkSupported: true,
  },
  {
    key: "x",
    displayName: "X",
    mediaKinds: ["still_image", "video"],
    supportsDirectPublish: false,
    referralLinkSupported: true,
  },
  {
    key: "linkedin",
    displayName: "LinkedIn",
    mediaKinds: ["still_image", "video"],
    supportsDirectPublish: false,
    referralLinkSupported: true,
  },
  {
    key: "pinterest",
    displayName: "Pinterest",
    mediaKinds: ["still_image"],
    supportsDirectPublish: false,
    referralLinkSupported: true,
  },
  {
    key: "snapchat",
    displayName: "Snapchat",
    mediaKinds: ["still_image", "video"],
    supportsDirectPublish: false,
    referralLinkSupported: true,
  },
  {
    key: "youtube",
    displayName: "YouTube",
    mediaKinds: ["video", "still_image"],
    supportsDirectPublish: false,
    referralLinkSupported: true,
  },
  {
    key: "website",
    displayName: "Websites",
    mediaKinds: ["still_image"],
    supportsDirectPublish: false,
    referralLinkSupported: true,
  },
] as const;

export const SHARED_MARKETING_FORMATS: readonly SharedMarketingFormatDefinition[] = [
  {
    key: "img_1200x628",
    widthPx: 1200,
    heightPx: 628,
    mediaKind: "still_image",
    aspectLabel: "1.91:1",
    recommendedChannels: ["facebook", "instagram", "x", "linkedin", "website"],
    verifiedAgainst: "Meta Ads Guide / LinkedIn single-image / X website card landscape",
  },
  {
    key: "img_1080x1080",
    widthPx: 1080,
    heightPx: 1080,
    mediaKind: "still_image",
    aspectLabel: "1:1",
    recommendedChannels: ["facebook", "instagram", "tiktok", "linkedin", "x"],
    verifiedAgainst: "Meta feed square / Instagram feed / LinkedIn square",
  },
  {
    key: "img_1080x1350",
    widthPx: 1080,
    heightPx: 1350,
    mediaKind: "still_image",
    aspectLabel: "4:5",
    recommendedChannels: ["instagram", "facebook"],
    verifiedAgainst: "Instagram feed portrait recommendation",
  },
  {
    key: "img_1080x1920",
    widthPx: 1080,
    heightPx: 1920,
    mediaKind: "still_image",
    aspectLabel: "9:16",
    recommendedChannels: ["instagram", "facebook", "tiktok", "snapchat"],
    verifiedAgainst: "Meta Stories/Reels / TikTok vertical / Snapchat 9:16",
  },
  {
    key: "img_1920x1080",
    widthPx: 1920,
    heightPx: 1080,
    mediaKind: "still_image",
    aspectLabel: "16:9",
    recommendedChannels: ["youtube", "website", "x"],
    verifiedAgainst: "YouTube landscape / website hero",
  },
  {
    key: "img_1500x500",
    widthPx: 1500,
    heightPx: 500,
    mediaKind: "still_image",
    aspectLabel: "3:1",
    recommendedChannels: ["x", "website"],
    verifiedAgainst: "X header / wide web banner",
  },
  {
    key: "img_728x90",
    widthPx: 728,
    heightPx: 90,
    mediaKind: "still_image",
    aspectLabel: "banner",
    recommendedChannels: ["website"],
    verifiedAgainst: "IAB leaderboard",
  },
  {
    key: "img_300x250",
    widthPx: 300,
    heightPx: 250,
    mediaKind: "still_image",
    aspectLabel: "medium_rectangle",
    recommendedChannels: ["website"],
    verifiedAgainst: "IAB medium rectangle",
  },
  {
    key: "img_300x600",
    widthPx: 300,
    heightPx: 600,
    mediaKind: "still_image",
    aspectLabel: "half_page",
    recommendedChannels: ["website"],
    verifiedAgainst: "IAB half-page",
  },
] as const;

const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_BYTES = 20 * 1024 * 1024;

export function getSharedMarketingFormat(
  key: string,
): SharedMarketingFormatDefinition | null {
  return SHARED_MARKETING_FORMATS.find((f) => f.key === key) ?? null;
}

export function validateSharedMarketingAssetUpload(input: {
  formatKey: string;
  mimeType: string;
  byteSize: number;
  widthPx: number;
  heightPx: number;
  mediaKind: SharedMarketingMediaKind;
}): { ok: true } | { ok: false; issues: string[] } {
  const issues: string[] = [];
  const format = getSharedMarketingFormat(input.formatKey);
  if (!format) issues.push("unknown_format");
  if (format && format.mediaKind !== input.mediaKind) issues.push("media_kind_mismatch");
  if (!ALLOWED_MIME.has(input.mimeType)) issues.push("invalid_mime");
  if (!(input.byteSize > 0) || input.byteSize > MAX_BYTES) issues.push("invalid_byte_size");
  if (format && (input.widthPx !== format.widthPx || input.heightPx !== format.heightPx)) {
    issues.push("dimension_mismatch");
  }
  return issues.length ? { ok: false, issues } : { ok: true };
}

/**
 * Personal channel referral URL — no secrets/PII. Channel id is validated allowlist only.
 */
export function buildChannelReferralHref(input: {
  destinationBaseUrl: string;
  sellerToken: string;
  channel: SharedMarketingChannelKey;
  campaignKey?: string;
  productKey?: string;
}): string | null {
  try {
    const u = new URL(input.destinationBaseUrl);
    if (u.protocol !== "https:") return null;
    if (!/^[a-z0-9_-]{8,64}$/i.test(input.sellerToken)) return null;
    u.searchParams.set("aipify_sp", input.sellerToken);
    u.searchParams.set("aipify_ch", input.channel);
    if (input.campaignKey) u.searchParams.set("aipify_camp", input.campaignKey.slice(0, 64));
    if (input.productKey) u.searchParams.set("aipify_prod", input.productKey.slice(0, 64));
    return u.toString();
  } catch {
    return null;
  }
}

/** Agent 3 publish event payload shape — emit only; no email send here. */
export type SharedMarketingPublishEvent = {
  eventType: "shared_marketing.package_published";
  ownerTenantId: string;
  programKind: SharedMarketingProgramKind;
  programId: string;
  packageId: string;
  versionNo: number;
  locale: string;
  sellerDeepLinkPath: string;
  dedupeKey: string;
};

export function buildSharedMarketingPublishEvent(input: {
  ownerTenantId: string;
  programKind: SharedMarketingProgramKind;
  programId: string;
  packageId: string;
  versionNo: number;
  locale: string;
}): SharedMarketingPublishEvent {
  const dedupeKey = [
    "sm_pub",
    input.ownerTenantId,
    input.programKind,
    input.packageId,
    String(input.versionNo),
    input.locale,
  ].join(":");
  return {
    eventType: "shared_marketing.package_published",
    ownerTenantId: input.ownerTenantId,
    programKind: input.programKind,
    programId: input.programId,
    packageId: input.packageId,
    versionNo: input.versionNo,
    locale: input.locale,
    sellerDeepLinkPath: `/app/sales-partner/marketing?package=${encodeURIComponent(input.packageId)}`,
    dedupeKey,
  };
}
