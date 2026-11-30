import type { Translator } from "@/lib/i18n/translate";
import type { SharedMarketingBannerLibraryLabels } from "@/components/shared-marketing/SharedMarketingBannerLibraryPanel";

function shelfFrom(t: Translator, p: string, pick: (key: string, en: string) => string) {
  return {
    title: pick("bannerShelfTitle", "Published campaigns"),
    subtitle: pick(
      "bannerShelfSubtitle",
      "Download, copy, and share only when a campaign is published for your program.",
    ),
    emptyTitle: pick("bannerShelfEmptyTitle", "No published campaigns yet"),
    emptyBody: pick(
      "bannerShelfEmptyBody",
      "Published banner packages appear here for sellers. Drafts stay invisible.",
    ),
    download: pick("bannerShelfDownload", "Download"),
    copyText: pick("bannerShelfCopyText", "Copy text"),
    copyLink: pick("bannerShelfCopyLink", "Copy link"),
    share: pick("bannerShelfShare", "Share"),
    channelReady: pick("bannerShelfChannelReady", "Channel ready"),
    channelPending: pick("bannerShelfChannelPending", "Not ready"),
    personalLinkMissing: pick(
      "bannerShelfPersonalLinkMissing",
      "A personal sales link is not available yet.",
    ),
    copied: pick("bannerShelfCopied", "Copied"),
    shareUnavailable: pick(
      "bannerShelfShareUnavailable",
      "Sharing is not available for this campaign yet.",
    ),
  };
}

/**
 * Platform Growth Partners materials — banner library labels.
 */
export function buildPlatformBannerLibraryLabels(t: Translator): SharedMarketingBannerLibraryLabels {
  const p = "platform.sellers.materials";
  const pick = (key: string, en: string) => {
    const value = t(`${p}.${key}`);
    if (!value || value === `${p}.${key}` || value.startsWith("platform.")) return en;
    return value;
  };
  return {
    title: pick("bannerLibraryTitle", "Banner library"),
    subtitle: pick(
      "bannerLibrarySubtitle",
      "Shared channel and format registry for Growth Partners marketing materials.",
    ),
    channelsTitle: pick("bannerChannelsTitle", "Channels"),
    formatsTitle: pick("bannerFormatsTitle", "Formats"),
    uploadTitle: pick("bannerUploadTitle", "Upload images"),
    uploadHint: pick(
      "bannerUploadHint",
      "Upload stays gated until Core writers and storage are activated.",
    ),
    createPackage: pick("bannerCreatePackage", "Create banner package"),
    writesBlocked: pick(
      "bannerWritesBlocked",
      "Banner upload and publish stay closed until Core writers are activated.",
    ),
    formatReadyNote: pick(
      "bannerFormatReadyNote",
      "Format-ready means published and size-validated — not ad-network approval.",
    ),
    emptyCampaigns: pick("bannerEmptyCampaigns", "No banner packages yet."),
    programKindLabel: pick("bannerProgramKind", "Program"),
    programTenant: pick("bannerProgramTenant", "Company seller program"),
    programGrowth: pick("bannerProgramGrowth", "Aipify Growth Partners"),
    programAipify: pick("bannerProgramAipify", "Aipify owned"),
    noticeCorePending: pick(
      "bannerNoticeCorePending",
      "Campaign storage is not connected yet. You can prepare channels and formats; publishing opens when Core is ready.",
    ),
    noticeWriterClosed: pick(
      "bannerNoticeWriterClosed",
      "Creating and editing banner packages is not available yet for your program.",
    ),
    noticeStorageClosed: pick(
      "bannerNoticeStorageClosed",
      "Secure file storage for banners is not open yet.",
    ),
    noticePublishClosed: pick(
      "bannerNoticePublishClosed",
      "Publishing banner packages is not available yet.",
    ),
    noticeEmptyVerified: pick(
      "bannerNoticeEmptyVerified",
      "No banner packages yet. Create one when upload is available.",
    ),
    noticeUnavailable: pick(
      "bannerNoticeUnavailable",
      "Campaign list could not be loaded. Try again shortly.",
    ),
    dimensionMismatch: pick(
      "bannerDimensionMismatch",
      "Image size does not match the selected format.",
    ),
    dimensionOk: pick("bannerDimensionOk", "Image matches the selected format (local check)."),
    campaignsTitle: pick("bannerCampaignsTitle", "Campaign packages"),
    statusDraft: pick("bannerStatusDraft", "Draft"),
    statusPublished: pick("bannerStatusPublished", "Published"),
    statusWithdrawn: pick("bannerStatusWithdrawn", "Withdrawn"),
    shelf: shelfFrom(t, p, pick),
  };
}
