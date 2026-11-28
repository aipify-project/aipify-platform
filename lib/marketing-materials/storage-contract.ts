import {
  isMarketingMaterialsStorageActivated,
} from "./activation-gates";
import {
  MARKETING_MATERIALS_ALLOWED_FILE_EXTENSIONS,
  MARKETING_MATERIALS_FORBIDDEN_EXTENSIONS,
  MARKETING_MATERIALS_SIGNED_URL_TTL_SECONDS,
} from "./constants";

export const MARKETING_MATERIALS_STORAGE = {
  get status() {
    return isMarketingMaterialsStorageActivated()
      ? ("activated" as const)
      : ("blocked_missing_owner_yes" as const);
  },
  bucket: "marketing-materials",
  pathPrefixRule: "marketing/{program_key}/{material_type}/{material_id}/{safe_filename}",
  signedUploadTtlSeconds: MARKETING_MATERIALS_SIGNED_URL_TTL_SECONDS,
  signedDownloadTtlSeconds: MARKETING_MATERIALS_SIGNED_URL_TTL_SECONDS,
  maxBytes: 25 * 1024 * 1024,
  allowedExtensions: MARKETING_MATERIALS_ALLOWED_FILE_EXTENSIONS,
  forbiddenExtensions: MARKETING_MATERIALS_FORBIDDEN_EXTENSIONS,
  rejectActiveHtmlSvgScript: true,
  rejectExecutables: true,
  requireServerMagicByteCheck: true,
  quarantineBeforePublish: true,
  noPublicRawPaths: true,
  noServiceRoleToClient: true,
  noPhysicalDeleteWithoutYes: true,
  note:
    "Draft/withdrawn never served to sellers. Issued signed URLs may live until TTL after withdraw.",
} as const;

export function isForbiddenMarketingMaterialsExtension(filename: string): boolean {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  return (MARKETING_MATERIALS_FORBIDDEN_EXTENSIONS as readonly string[]).includes(ext);
}

export function isAllowedMarketingMaterialsExtension(filename: string): boolean {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (!ext) return false;
  if (isForbiddenMarketingMaterialsExtension(filename)) return false;
  return (MARKETING_MATERIALS_ALLOWED_FILE_EXTENSIONS as readonly string[]).includes(ext);
}

/** Client never gets a write path while storage is gated for this Core binding. */
export function assertMarketingMaterialsStorageWriteAllowed(): {
  ok: boolean;
  reason: string | null;
} {
  if (!isMarketingMaterialsStorageActivated()) {
    return { ok: false, reason: "storage_not_activated" };
  }
  return { ok: true, reason: null };
}
