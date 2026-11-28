import {
  MARKETING_MATERIALS_ALLOWED_FILE_EXTENSIONS,
  type MarketingMaterialType,
} from "./constants";
import { isAllowedMarketingMaterialsExtension } from "./storage-contract";

/** Private object path contract for marketing-materials bucket (not activated). */
export const MARKETING_MATERIALS_OBJECT_PATH_PATTERN =
  /^marketing\/[a-z0-9_-]+\/(banner|link|file|email)\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,128}$/;

export function buildMarketingMaterialsObjectPath(input: {
  programKey: string;
  materialType: MarketingMaterialType;
  materialId: string;
  safeFilename: string;
}): string {
  const program = input.programKey.trim().toLowerCase();
  const filename = input.safeFilename.trim();
  if (!/^[a-z0-9_-]+$/.test(program)) {
    throw new Error("invalid_program_key");
  }
  if (!/^[0-9a-f-]{36}$/i.test(input.materialId)) {
    throw new Error("invalid_material_id");
  }
  if (!/^[A-Za-z0-9._-]{1,128}$/.test(filename)) {
    throw new Error("invalid_filename");
  }
  if (!isAllowedMarketingMaterialsExtension(filename)) {
    throw new Error("forbidden_extension");
  }
  const path = `marketing/${program}/${input.materialType}/${input.materialId.toLowerCase()}/${filename}`;
  if (!MARKETING_MATERIALS_OBJECT_PATH_PATTERN.test(path)) {
    throw new Error("invalid_object_path");
  }
  return path;
}

export function assertMarketingMaterialsUploadBytes(input: {
  bytes: Uint8Array;
  declaredMime: string;
  filename: string;
  maxBytes?: number;
}): { ok: true } | { ok: false; reason: string } {
  const max = input.maxBytes ?? 25 * 1024 * 1024;
  if (input.bytes.byteLength <= 0) return { ok: false, reason: "empty_file" };
  if (input.bytes.byteLength > max) return { ok: false, reason: "too_large" };
  if (!isAllowedMarketingMaterialsExtension(input.filename)) {
    return { ok: false, reason: "forbidden_extension" };
  }

  const mime = input.declaredMime.toLowerCase();
  const allowedMime = new Set([
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "application/pdf",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ]);
  if (!allowedMime.has(mime)) return { ok: false, reason: "forbidden_mime" };

  const b = input.bytes;
  // Reject obvious HTML/SVG payloads even if extension/MIME lies.
  const head = new TextDecoder("utf-8", { fatal: false }).decode(b.slice(0, 64)).toLowerCase();
  if (head.includes("<!doctype html") || head.includes("<html") || head.includes("<svg")) {
    return { ok: false, reason: "active_markup_rejected" };
  }

  // Magic-byte spot checks (fixtures / local validation — not a full scanner).
  if (mime === "image/png" && !(b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)) {
    return { ok: false, reason: "magic_mismatch" };
  }
  if (mime === "image/jpeg" && !(b[0] === 0xff && b[1] === 0xd8)) {
    return { ok: false, reason: "magic_mismatch" };
  }
  if (mime === "application/pdf" && !(b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46)) {
    return { ok: false, reason: "magic_mismatch" };
  }

  void MARKETING_MATERIALS_ALLOWED_FILE_EXTENSIONS;
  return { ok: true };
}
