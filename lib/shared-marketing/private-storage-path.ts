import {
  SALES_PARTNER_PRIVATE_ALLOWED_EXTENSIONS,
  SALES_PARTNER_PRIVATE_ALLOWED_MIME,
  SALES_PARTNER_PRIVATE_FORBIDDEN_EXTENSIONS,
  SALES_PARTNER_PRIVATE_MATERIAL_CATEGORIES,
  SALES_PARTNER_PRIVATE_MAX_BYTES,
  type SalesPartnerPrivateMaterialCategory,
} from "./private-storage-contract";
import type { SharedMarketingProgramKind } from "./channel-formats";

const PROGRAM_KINDS = new Set<SharedMarketingProgramKind>([
  "tenant_commercial",
  "growth_partners_csp",
  "aipify_owned",
]);

/** Exact object path regex — rejects `..`, absolute paths, and mixed planes. */
export const SALES_PARTNER_PRIVATE_OBJECT_PATH_PATTERN =
  /^sp\/(tenant_commercial|growth_partners_csp|aipify_owned)\/[0-9a-f-]{36}\/[0-9a-f-]{36}\/(product_image|campaign_image|sales_material|document_pdf|presentation|other_allowed)\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,128}$/;

export function isForbiddenSalesPartnerPrivateExtension(filename: string): boolean {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  return (SALES_PARTNER_PRIVATE_FORBIDDEN_EXTENSIONS as readonly string[]).includes(ext);
}

export function isAllowedSalesPartnerPrivateExtension(filename: string): boolean {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (!ext) return false;
  if (isForbiddenSalesPartnerPrivateExtension(filename)) return false;
  return (SALES_PARTNER_PRIVATE_ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
}

export function sanitizeSalesPartnerPrivateFilename(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes("..") || /[/\\]/.test(trimmed)) return null;
  if (!/^[A-Za-z0-9._-]{1,128}$/.test(trimmed)) return null;
  if (!isAllowedSalesPartnerPrivateExtension(trimmed)) return null;
  return trimmed;
}

export function buildSalesPartnerPrivateObjectPath(input: {
  programKind: SharedMarketingProgramKind;
  ownerTenantId: string;
  programId: string;
  category: SalesPartnerPrivateMaterialCategory;
  assetId: string;
  safeFilename: string;
}): string {
  if (!PROGRAM_KINDS.has(input.programKind)) {
    throw new Error("invalid_program_kind");
  }
  if (!(SALES_PARTNER_PRIVATE_MATERIAL_CATEGORIES as readonly string[]).includes(input.category)) {
    throw new Error("invalid_category");
  }
  for (const id of [input.ownerTenantId, input.programId, input.assetId]) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("invalid_uuid");
  }
  const filename = sanitizeSalesPartnerPrivateFilename(input.safeFilename);
  if (!filename) throw new Error("invalid_filename");

  const path = [
    "sp",
    input.programKind,
    input.ownerTenantId.toLowerCase(),
    input.programId.toLowerCase(),
    input.category,
    input.assetId.toLowerCase(),
    filename,
  ].join("/");

  if (!SALES_PARTNER_PRIVATE_OBJECT_PATH_PATTERN.test(path)) {
    throw new Error("invalid_object_path");
  }
  if (path.includes("..") || path.includes("//") || path.startsWith("/")) {
    throw new Error("path_traversal_rejected");
  }
  return path;
}

export function assertSalesPartnerPrivateUploadBytes(input: {
  bytes: Uint8Array;
  declaredMime: string;
  filename: string;
  maxBytes?: number;
}): { ok: true } | { ok: false; reason: string } {
  const max = input.maxBytes ?? SALES_PARTNER_PRIVATE_MAX_BYTES;
  if (input.bytes.byteLength <= 0) return { ok: false, reason: "empty_file" };
  if (input.bytes.byteLength > max) return { ok: false, reason: "too_large" };
  if (!isAllowedSalesPartnerPrivateExtension(input.filename)) {
    return { ok: false, reason: "forbidden_extension" };
  }

  const mime = input.declaredMime.toLowerCase();
  if (!(SALES_PARTNER_PRIVATE_ALLOWED_MIME as readonly string[]).includes(mime)) {
    return { ok: false, reason: "forbidden_mime" };
  }

  const head = new TextDecoder("utf-8", { fatal: false })
    .decode(input.bytes.slice(0, 64))
    .toLowerCase();
  if (head.includes("<!doctype html") || head.includes("<html") || head.includes("<svg")) {
    return { ok: false, reason: "active_markup_rejected" };
  }

  const b = input.bytes;
  if (mime === "image/png" && !(b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)) {
    return { ok: false, reason: "magic_mismatch" };
  }
  if (mime === "image/jpeg" && !(b[0] === 0xff && b[1] === 0xd8)) {
    return { ok: false, reason: "magic_mismatch" };
  }
  if (mime === "application/pdf" && !(b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46)) {
    return { ok: false, reason: "magic_mismatch" };
  }

  return { ok: true };
}

/** Seller download authz rules (enforced in API + Core RPC postflight). */
export function sellerMayAccessPrivateMaterial(input: {
  membershipStatus: string;
  membershipRole: string;
  materialStatus: string;
  materialProgramKind: SharedMarketingProgramKind;
  actorProgramKind: SharedMarketingProgramKind;
}): { ok: true } | { ok: false; reason: string } {
  if (input.membershipStatus !== "active") {
    return { ok: false, reason: "seller_not_active" };
  }
  if (input.membershipRole !== "seller") {
    return { ok: false, reason: "seller_role_required" };
  }
  if (input.materialStatus !== "published") {
    return { ok: false, reason: "material_not_published" };
  }
  if (input.materialProgramKind !== input.actorProgramKind) {
    return { ok: false, reason: "program_kind_isolation" };
  }
  return { ok: true };
}
