/**
 * Sales Partner / shared-marketing private file storage contract (Agent 4 V10).
 * Reuses marketing-materials validation patterns. No public bucket.
 * Bucket + policies are SQL candidates — fail-closed until owner YES.
 */

import { resolveMerchantStagingGate } from "@/lib/sales-partner-commercial-product/staging-activation-gates";

export const SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED = resolveMerchantStagingGate(
  "SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED",
  false,
);

export const SALES_PARTNER_PRIVATE_STORAGE_BUCKET = "sales-partner-private" as const;

/** Short-lived signed URLs only — never expose service_role to the client. */
export const SALES_PARTNER_PRIVATE_SIGNED_URL_TTL_SECONDS = 120 as const;

export const SALES_PARTNER_PRIVATE_MAX_BYTES = 25 * 1024 * 1024;

export const SALES_PARTNER_PRIVATE_MATERIAL_CATEGORIES = [
  "product_image",
  "campaign_image",
  "sales_material",
  "document_pdf",
  "presentation",
  "other_allowed",
] as const;

export type SalesPartnerPrivateMaterialCategory =
  (typeof SALES_PARTNER_PRIVATE_MATERIAL_CATEGORIES)[number];

export const SALES_PARTNER_PRIVATE_ALLOWED_EXTENSIONS = [
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "pdf",
  "pptx",
  "ppt",
] as const;

export const SALES_PARTNER_PRIVATE_FORBIDDEN_EXTENSIONS = [
  "html",
  "htm",
  "svg",
  "js",
  "mjs",
  "exe",
  "sh",
  "bat",
  "cmd",
  "php",
  "wasm",
] as const;

export const SALES_PARTNER_PRIVATE_ALLOWED_MIME = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;

/**
 * Path contract (no traversal):
 * sp/{program_kind}/{owner_tenant_id}/{program_id}/{category}/{asset_id}/{safe_filename}
 * program_kind is tenant_commercial | growth_partners_csp — never mixed in one object.
 */
export const SALES_PARTNER_PRIVATE_PATH_PREFIX_RULE =
  "sp/{program_kind}/{owner_tenant_id}/{program_id}/{category}/{asset_id}/{safe_filename}" as const;

export const SALES_PARTNER_PRIVATE_STORAGE = {
  get status() {
    return SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED
      ? ("activated" as const)
      : ("blocked_missing_owner_yes" as const);
  },
  bucket: SALES_PARTNER_PRIVATE_STORAGE_BUCKET,
  pathPrefixRule: SALES_PARTNER_PRIVATE_PATH_PREFIX_RULE,
  signedUploadTtlSeconds: SALES_PARTNER_PRIVATE_SIGNED_URL_TTL_SECONDS,
  signedDownloadTtlSeconds: SALES_PARTNER_PRIVATE_SIGNED_URL_TTL_SECONDS,
  maxBytes: SALES_PARTNER_PRIVATE_MAX_BYTES,
  allowedExtensions: SALES_PARTNER_PRIVATE_ALLOWED_EXTENSIONS,
  forbiddenExtensions: SALES_PARTNER_PRIVATE_FORBIDDEN_EXTENSIONS,
  allowedMime: SALES_PARTNER_PRIVATE_ALLOWED_MIME,
  categories: SALES_PARTNER_PRIVATE_MATERIAL_CATEGORIES,
  rejectActiveHtmlSvgScript: true,
  rejectExecutables: true,
  requireServerMagicByteCheck: true,
  quarantineBeforePublish: true,
  noPublicRawPaths: true,
  noServiceRoleToClient: true,
  noPhysicalDeleteWithoutYes: true,
  isolateGrowthPartnersFromMerchant: true,
  suspendedSellersLoseAccess: true,
  note:
    "Draft/archived never served to sellers. Signed URLs expire at TTL. Growth Partners CSP and tenant_commercial paths are isolated by program_kind.",
} as const;

export const SALES_PARTNER_PRIVATE_STORAGE_SQL_CANDIDATES = {
  capacityRoleFilter:
    "supabase/migrations/candidates/20261204200000_sales_partner_active_seller_capacity_role_filter_v10.sql",
  materialFiles:
    "supabase/migrations/candidates/20261204210000_sales_partner_private_material_files_v10.sql",
  storageBucket:
    "supabase/migrations/candidates/20261204220000_sales_partner_private_storage_bucket_v10.sql",
} as const;

export function isSalesPartnerPrivateStorageWriteAllowed(): {
  ok: boolean;
  reason: string | null;
} {
  if (!SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED) {
    return { ok: false, reason: "storage_not_activated" };
  }
  return { ok: true, reason: null };
}
