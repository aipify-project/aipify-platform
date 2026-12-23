import { NextResponse } from "next/server";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { MERCHANT_MATERIALS_WRITES_ACTIVATED } from "@/lib/sales-partner-commercial-product/merchant-materials-gate";
import {
  SALES_PARTNER_PRIVATE_SIGNED_URL_TTL_SECONDS,
  SALES_PARTNER_PRIVATE_STORAGE,
  SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED,
  isSalesPartnerPrivateStorageWriteAllowed,
} from "@/lib/shared-marketing/private-storage-contract";
import {
  assertSalesPartnerPrivateUploadBytes,
  buildSalesPartnerPrivateObjectPath,
  sanitizeSalesPartnerPrivateFilename,
} from "@/lib/shared-marketing/private-storage-path";
import {
  SALES_PARTNER_PRIVATE_MATERIAL_CATEGORIES,
  type SalesPartnerPrivateMaterialCategory,
} from "@/lib/shared-marketing/private-storage-contract";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { authorizePublishedMerchantMaterialDownloadForSeller } from "@/lib/sales-partner-commercial-product/seller-merchant-materials-load";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Merchant Sales Partner — private material signed upload / download.
 * No service_role to client. Fail-closed until V10 storage YES.
 */
export async function POST(request: Request) {
  try {
    const access = await resolveCommercialPanelAccess({ prefer: "sales_partner_commercial" });
    if (access.kind === "unauthorized") {
      return NextResponse.json(
        { error: "unauthorized", error_code: "unauthorized" },
        { status: 401, headers: NO_STORE },
      );
    }
    if (
      access.kind !== "allowed" ||
      access.source !== "tenant_commercial" ||
      !access.organizationId ||
      !access.programId
    ) {
      return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
    }
    if (!MERCHANT_MATERIALS_WRITES_ACTIVATED) {
      return NextResponse.json({ error: "materials_writes_not_activated" }, { status: 403, headers: NO_STORE });
    }
    const storageGate = isSalesPartnerPrivateStorageWriteAllowed();
    if (!storageGate.ok) {
      return NextResponse.json({ error: storageGate.reason }, { status: 403, headers: NO_STORE });
    }

    const body = (await request.json().catch(() => null)) as {
      material_id?: string;
      program_id?: string;
      category?: string;
      filename?: string;
      mime?: string;
      byte_length?: number;
      magic_prefix_b64?: string;
    } | null;

    const materialId = typeof body?.material_id === "string" ? body.material_id.trim() : "";
    const programId =
      typeof body?.program_id === "string" && body.program_id.trim()
        ? body.program_id.trim()
        : access.programId;
    const category = typeof body?.category === "string" ? body.category.trim() : "";
    const filenameRaw = typeof body?.filename === "string" ? body.filename.trim() : "";
    const mime = typeof body?.mime === "string" ? body.mime.trim() : "";
    const filename = sanitizeSalesPartnerPrivateFilename(filenameRaw);

    if (
      !materialId ||
      !programId ||
      !filename ||
      !mime ||
      !(SALES_PARTNER_PRIVATE_MATERIAL_CATEGORIES as readonly string[]).includes(category)
    ) {
      return NextResponse.json({ error: "invalid_payload" }, { status: 400, headers: NO_STORE });
    }

    if (typeof body?.magic_prefix_b64 !== "string" || !body.magic_prefix_b64.trim()) {
      return NextResponse.json({ error: "magic_prefix_required" }, { status: 400, headers: NO_STORE });
    }

    let prefixBytes: Uint8Array;
    try {
      prefixBytes = Uint8Array.from(Buffer.from(body.magic_prefix_b64, "base64"));
    } catch {
      return NextResponse.json({ error: "invalid_magic_prefix" }, { status: 400, headers: NO_STORE });
    }

    const declaredLen =
      typeof body?.byte_length === "number" && Number.isFinite(body.byte_length)
        ? Math.max(prefixBytes.byteLength, Math.floor(body.byte_length))
        : prefixBytes.byteLength;
    const probe = new Uint8Array(Math.min(declaredLen, SALES_PARTNER_PRIVATE_STORAGE.maxBytes));
    probe.set(prefixBytes.subarray(0, Math.min(prefixBytes.byteLength, probe.byteLength)));

    const bytesCheck = assertSalesPartnerPrivateUploadBytes({
      bytes: probe,
      declaredMime: mime,
      filename,
      maxBytes: SALES_PARTNER_PRIVATE_STORAGE.maxBytes,
    });
    if (!bytesCheck.ok) {
      return NextResponse.json(
        { error: "content_rejected", reason: bytesCheck.reason },
        { status: 400, headers: NO_STORE },
      );
    }

    let objectPath: string;
    try {
      objectPath = buildSalesPartnerPrivateObjectPath({
        programKind: "tenant_commercial",
        ownerTenantId: access.organizationId,
        programId,
        category: category as SalesPartnerPrivateMaterialCategory,
        assetId: materialId,
        safeFilename: filename,
      });
    } catch {
      return NextResponse.json({ error: "invalid_object_path" }, { status: 400, headers: NO_STORE });
    }

    const supabase = await createClient();
    const { data, error } = await supabase.storage
      .from(SALES_PARTNER_PRIVATE_STORAGE.bucket)
      .createSignedUploadUrl(objectPath);

    if (error || !data?.signedUrl) {
      return NextResponse.json(
        {
          error: "signed_upload_failed",
          detail: "bucket_or_policy_pending_owner_yes",
          storage_activated: SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED,
        },
        { status: 503, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        found: true,
        bucket: SALES_PARTNER_PRIVATE_STORAGE.bucket,
        path: objectPath,
        signed_url: data.signedUrl,
        token: data.token,
        ttl_seconds: SALES_PARTNER_PRIVATE_SIGNED_URL_TTL_SECONDS,
        note: SALES_PARTNER_PRIVATE_STORAGE.note,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "storage_intent_failed" }, { status: 500, headers: NO_STORE });
  }
}

export async function GET(request: Request) {
  try {
    const access = await resolveCommercialPanelAccess({ prefer: "sales_partner_commercial" });
    if (access.kind === "unauthorized") {
      return NextResponse.json(
        { error: "unauthorized", error_code: "unauthorized" },
        { status: 401, headers: NO_STORE },
      );
    }
    if (access.kind !== "allowed") {
      return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
    }
    if (!SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED) {
      return NextResponse.json({ error: "storage_not_activated" }, { status: 403, headers: NO_STORE });
    }

    const materialId = new URL(request.url).searchParams.get("material_id")?.trim() ?? "";
    if (!/^[0-9a-f-]{36}$/i.test(materialId)) {
      return NextResponse.json({ error: "invalid_material_id" }, { status: 400, headers: NO_STORE });
    }

    const supabase = await createClient();
    let storagePath: string | null = null;
    let mimeType: string | null = null;
    let originalFilename: string | null = null;

    if (access.source === "tenant_seller") {
      const sellerAuthz = await authorizePublishedMerchantMaterialDownloadForSeller({
        supabase,
        materialId,
      });
      if (!sellerAuthz.ok) {
        return NextResponse.json(
          { error: sellerAuthz.reason },
          { status: sellerAuthz.reason === "unavailable" ? 503 : 403, headers: NO_STORE },
        );
      }
      storagePath = sellerAuthz.storage_path;
      mimeType = sellerAuthz.mime_type;
      originalFilename = sellerAuthz.original_filename;
    } else {
      const { data, error } = await supabase.rpc("authorize_sales_partner_merchant_material_download", {
        p_material_id: materialId,
      });
      if (error) {
        return NextResponse.json(
          { error: "authorize_rpc_unavailable" },
          { status: 503, headers: NO_STORE },
        );
      }

      const authz = (data ?? {}) as {
        ok?: boolean;
        reason?: string;
        storage_path?: string;
        mime_type?: string;
        original_filename?: string;
      };
      if (!authz.ok || !authz.storage_path) {
        return NextResponse.json(
          { error: authz.reason ?? "download_forbidden" },
          { status: 403, headers: NO_STORE },
        );
      }
      storagePath = authz.storage_path;
      mimeType = authz.mime_type ?? null;
      originalFilename = authz.original_filename ?? null;
    }

    if (!storagePath) {
      return NextResponse.json({ error: "download_forbidden" }, { status: 403, headers: NO_STORE });
    }

    let signed;
    try {
      const storageClient =
        access.source === "tenant_seller" ? createServiceRoleClient() : supabase;
      signed = await storageClient.storage
        .from(SALES_PARTNER_PRIVATE_STORAGE.bucket)
        .createSignedUrl(storagePath, SALES_PARTNER_PRIVATE_SIGNED_URL_TTL_SECONDS);
    } catch {
      return NextResponse.json({ error: "unavailable" }, { status: 503, headers: NO_STORE });
    }

    if (signed.error || !signed.data?.signedUrl) {
      return NextResponse.json({ error: "signed_download_failed" }, { status: 503, headers: NO_STORE });
    }

    return NextResponse.json(
      {
        found: true,
        signed_url: signed.data.signedUrl,
        ttl_seconds: SALES_PARTNER_PRIVATE_SIGNED_URL_TTL_SECONDS,
        mime_type: mimeType,
        original_filename: originalFilename,
        path: storagePath,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "download_failed" }, { status: 500, headers: NO_STORE });
  }
}
