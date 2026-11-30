/**
 * Shared marketing package DTO — matches Agent 4 V5 handoff.
 * UI types against this; Core persistence stays fail-closed until YES.
 */

import type {
  SharedMarketingChannelKey,
  SharedMarketingFormatKey,
  SharedMarketingMediaKind,
  SharedMarketingProgramKind,
} from "./channel-formats";

export type SharedMarketingPackageStatus = "draft" | "published" | "withdrawn";

export type SharedMarketingPackageLocale = {
  locale: string;
  approvedTitle: string;
  approvedBody: string;
  status: SharedMarketingPackageStatus | string;
};

export type SharedMarketingPackageAsset = {
  formatKey: SharedMarketingFormatKey | string;
  mediaKind: SharedMarketingMediaKind | string;
  mimeType: string;
  widthPx: number;
  heightPx: number;
  channels: SharedMarketingChannelKey[];
  previewHint?: string | null;
  /** Signed URL when storage activated — never invent. */
  downloadUrl?: string | null;
};

export type SharedMarketingChannelReady = {
  ready: boolean;
  reason: string;
};

export type SharedMarketingPackageRow = {
  id: string;
  ownerTenantId: string;
  programKind: SharedMarketingProgramKind | string;
  programId: string;
  productKey: string;
  campaignKey: string;
  status: SharedMarketingPackageStatus;
  defaultLocale: string;
  title: string;
  description: string;
  versionNo: number;
  locales: SharedMarketingPackageLocale[];
  assets: SharedMarketingPackageAsset[];
  channelReady: Partial<Record<SharedMarketingChannelKey, SharedMarketingChannelReady>>;
};

export type SharedMarketingPackagesResponse = {
  packages: SharedMarketingPackageRow[];
  programKind: string;
  persisted: boolean;
  writesActivated: boolean;
  publishActivated: boolean;
  storageActivated: boolean;
  notice?: string | null;
  error?: string;
};

/** Map Core notice codes to customer-facing copy keys (resolved in UI labels). */
export type SharedMarketingCustomerNoticeKey =
  | "core_pending"
  | "writer_closed"
  | "storage_closed"
  | "publish_closed"
  | "empty_verified"
  | "unavailable";

export function resolveSharedMarketingCustomerNotice(input: {
  notice?: string | null;
  error?: string | null;
  persisted: boolean;
  writesActivated: boolean;
  storageActivated: boolean;
  publishActivated: boolean;
  packageCount: number;
}): SharedMarketingCustomerNoticeKey {
  if (input.error) return "unavailable";
  if (!input.writesActivated) return "writer_closed";
  if (!input.storageActivated) return "storage_closed";
  if (!input.publishActivated && input.packageCount === 0) return "publish_closed";
  if (!input.persisted || input.notice === "shared_marketing_core_pending") {
    return "core_pending";
  }
  if (input.packageCount === 0) return "empty_verified";
  return "empty_verified";
}

export function programKindDisplayKey(
  programKind: string,
): "tenant" | "growth" | "aipify" | "unknown" {
  if (programKind === "tenant_commercial") return "tenant";
  if (programKind === "growth_partners_csp") return "growth";
  if (programKind === "aipify_owned") return "aipify";
  return "unknown";
}
