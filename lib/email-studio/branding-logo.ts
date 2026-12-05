/**
 * Branding logo upload contract — reuses Sales Partner private storage + branding PATCH.
 * No competing branding bucket. Fail-closed until private storage gate is open.
 */

import { randomUUID } from "node:crypto";
import {
  SALES_PARTNER_PRIVATE_STORAGE,
  SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED,
  isSalesPartnerPrivateStorageWriteAllowed,
} from "@/lib/shared-marketing/private-storage-contract";
import {
  assertSalesPartnerPrivateUploadBytes,
  buildSalesPartnerPrivateObjectPath,
  sanitizeSalesPartnerPrivateFilename,
} from "@/lib/shared-marketing/private-storage-path";
import { SALES_PARTNER_WHITE_LABEL_LOGO } from "@/lib/sales-partner-commercial-product/constants";
import { inspectSalesPartnerLogoBytes } from "@/lib/sales-partner-commercial-product/white-label";
import { isSalesPartnerBrandingWritesActivated } from "@/lib/sales-partner-commercial-product/branding-core";

/** Uses existing private-storage category — no schema change. */
export const EMAIL_STUDIO_BRANDING_LOGO_CATEGORY = "other_allowed" as const;

export type EmailStudioLogoUploadGate =
  | { ok: true }
  | {
      ok: false;
      reason:
        | "branding_writer_not_activated"
        | "storage_not_activated"
        | "materials_storage_gate_closed";
    };

export function gateEmailStudioBrandingLogoUpload(): EmailStudioLogoUploadGate {
  if (!isSalesPartnerBrandingWritesActivated()) {
    return { ok: false, reason: "branding_writer_not_activated" };
  }
  if (!SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED) {
    return { ok: false, reason: "storage_not_activated" };
  }
  const storage = isSalesPartnerPrivateStorageWriteAllowed();
  if (!storage.ok) {
    return { ok: false, reason: "materials_storage_gate_closed" };
  }
  return { ok: true };
}

export function buildEmailStudioBrandingLogoObjectPath(input: {
  organizationId: string;
  programId: string;
  filename: string;
  assetId?: string;
}): { ok: true; path: string; assetId: string } | { ok: false; reason: string } {
  const filename = sanitizeSalesPartnerPrivateFilename(input.filename);
  if (!filename) return { ok: false, reason: "invalid_filename" };
  const assetId = input.assetId ?? randomUUID();
  try {
    const path = buildSalesPartnerPrivateObjectPath({
      programKind: "tenant_commercial",
      ownerTenantId: input.organizationId,
      programId: input.programId,
      category: EMAIL_STUDIO_BRANDING_LOGO_CATEGORY,
      assetId,
      safeFilename: filename,
    });
    return { ok: true, path, assetId };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : "invalid_object_path" };
  }
}

export function validateEmailStudioLogoUploadProbe(input: {
  bytes: Uint8Array;
  declaredMime: string;
  filename: string;
  byteLength?: number;
}):
  | { ok: true; mime: "image/png" | "image/jpeg" | "image/webp" }
  | { ok: false; reason: string } {
  const inspected = inspectSalesPartnerLogoBytes(input.bytes, input.declaredMime);
  if (!inspected.ok) return { ok: false, reason: inspected.issue };
  const declaredLen =
    typeof input.byteLength === "number" && Number.isFinite(input.byteLength)
      ? Math.max(input.bytes.byteLength, Math.floor(input.byteLength))
      : input.bytes.byteLength;
  if (declaredLen > SALES_PARTNER_WHITE_LABEL_LOGO.maxBytes) {
    return { ok: false, reason: "logo_too_large" };
  }
  const probe = new Uint8Array(Math.min(declaredLen, SALES_PARTNER_PRIVATE_STORAGE.maxBytes));
  probe.set(input.bytes.subarray(0, Math.min(input.bytes.byteLength, probe.byteLength)));
  const privateCheck = assertSalesPartnerPrivateUploadBytes({
    bytes: probe,
    declaredMime: inspected.mime,
    filename: input.filename,
    maxBytes: SALES_PARTNER_WHITE_LABEL_LOGO.maxBytes,
  });
  if (!privateCheck.ok) return { ok: false, reason: privateCheck.reason };
  return { ok: true, mime: inspected.mime };
}

export function emailStudioBrandingLogoStorageNote(): string {
  return SALES_PARTNER_PRIVATE_STORAGE.note;
}
