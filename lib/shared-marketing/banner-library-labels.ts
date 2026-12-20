import type { Translator } from "@/lib/i18n/translate";
import type { SharedMarketingBannerLibraryLabels } from "@/components/shared-marketing/SharedMarketingBannerLibraryPanel";

/**
 * Platform Growth Partners materials — banner library labels.
 * Falls back to English leaf only when platform key missing (incomplete locale work).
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
      "Selected channels narrow recommended formats. Format-ready means size-validated for download/share — not automatic posting or ad-network approval.",
    ),
    emptyCampaigns: pick("bannerEmptyCampaigns", "No banner packages yet."),
    programKindLabel: pick("bannerProgramKind", "Program"),
    preview: pick("bannerPreview", "Preview"),
    download: pick("bannerDownload", "Download"),
    retry: pick("bannerRetry", "Try again"),
    unavailable: pick("bannerUnavailable", "Banner packages could not be loaded. Try again."),
    statusPublished: pick("bannerStatusPublished", "Published"),
    statusDraft: pick("bannerStatusDraft", "Draft"),
  };
}
