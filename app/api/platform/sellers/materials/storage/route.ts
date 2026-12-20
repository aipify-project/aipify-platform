import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import {
  isMarketingMaterialsStorageActivated,
  isMarketingMaterialsWritesActivated,
} from "@/lib/marketing-materials/activation-gates";
import {
  MARKETING_MATERIALS_SIGNED_URL_TTL_SECONDS,
  type MarketingMaterialType,
  MARKETING_MATERIALS_TYPES,
} from "@/lib/marketing-materials/constants";
import { MARKETING_MATERIALS_STORAGE } from "@/lib/marketing-materials/storage-contract";
import {
  assertMarketingMaterialsUploadBytes,
  buildMarketingMaterialsObjectPath,
} from "@/lib/marketing-materials/storage-path";
import { callCspRpc, failClosedJson } from "@/lib/certified-sales-partner";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Platform Admin — issue short-lived signed upload URL into private marketing-materials bucket.
 * Staging Core only via activation gates. No Production activation.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    if (!isMarketingMaterialsWritesActivated() || !isMarketingMaterialsStorageActivated()) {
      return NextResponse.json(
        { found: false, error: "storage_or_writers_not_activated" },
        { status: 403, headers: NO_STORE },
      );
    }

    const body = (await request.json().catch(() => null)) as {
      program_key?: string;
      material_type?: string;
      material_id?: string;
      filename?: string;
      mime?: string;
      byte_length?: number;
      magic_prefix_b64?: string;
    } | null;

    const materialType = typeof body?.material_type === "string" ? body.material_type.trim() : "";
    const materialId = typeof body?.material_id === "string" ? body.material_id.trim() : "";
    const filename = typeof body?.filename === "string" ? body.filename.trim() : "";
    const mime = typeof body?.mime === "string" ? body.mime.trim() : "";
    const programKey =
      typeof body?.program_key === "string" && body.program_key.trim()
        ? body.program_key.trim()
        : "aipify_partner_internal";

    if (!(MARKETING_MATERIALS_TYPES as readonly string[]).includes(materialType)) {
      return NextResponse.json({ error: "invalid_material_type" }, { status: 400, headers: NO_STORE });
    }
    if (!materialId || !filename || !mime) {
      return NextResponse.json({ error: "invalid_payload" }, { status: 400, headers: NO_STORE });
    }

    let objectPath: string;
    try {
      objectPath = buildMarketingMaterialsObjectPath({
        programKey,
        materialType: materialType as MarketingMaterialType,
        materialId,
        safeFilename: filename,
      });
    } catch {
      return NextResponse.json({ error: "invalid_object_path" }, { status: 400, headers: NO_STORE });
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
    const probe = new Uint8Array(Math.min(declaredLen, MARKETING_MATERIALS_STORAGE.maxBytes));
    probe.set(prefixBytes.subarray(0, Math.min(prefixBytes.byteLength, probe.byteLength)));

    const bytesCheck = assertMarketingMaterialsUploadBytes({
      bytes: probe,
      declaredMime: mime,
      filename,
      maxBytes: MARKETING_MATERIALS_STORAGE.maxBytes,
    });
    if (!bytesCheck.ok) {
      return NextResponse.json(
        { error: "content_rejected", reason: bytesCheck.reason },
        { status: 400, headers: NO_STORE },
      );
    }

    const { data, error } = await supabase.storage
      .from(MARKETING_MATERIALS_STORAGE.bucket)
      .createSignedUploadUrl(objectPath);

    if (error || !data?.signedUrl) {
      return NextResponse.json({ error: "signed_upload_failed" }, { status: 500, headers: NO_STORE });
    }

    return NextResponse.json(
      {
        found: true,
        bucket: MARKETING_MATERIALS_STORAGE.bucket,
        path: objectPath,
        signed_url: data.signedUrl,
        token: data.token,
        ttl_seconds: MARKETING_MATERIALS_SIGNED_URL_TTL_SECONDS,
        note: MARKETING_MATERIALS_STORAGE.note,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "storage_intent_failed" }, { status: 500, headers: NO_STORE });
  }
}

/** Platform Admin — short-lived signed preview/download. Never returns a public bucket URL. */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    if (!isMarketingMaterialsStorageActivated()) {
      return NextResponse.json(
        { found: false, error: "storage_not_activated" },
        { status: 403, headers: NO_STORE },
      );
    }

    const materialId = new URL(request.url).searchParams.get("material_id")?.trim() ?? "";
    if (!materialId) {
      return NextResponse.json({ error: "invalid_material_id" }, { status: 400, headers: NO_STORE });
    }

    const listed = await callCspRpc(supabase, "csp_list_sales_materials", {
      p_include_unpublished: true,
    });
    if (!listed.ready) {
      const closed = failClosedJson(listed);
      return NextResponse.json(closed.body, { status: closed.status, headers: NO_STORE });
    }
    const materials = Array.isArray((listed.data as { materials?: unknown[] } | null)?.materials)
      ? ((listed.data as { materials: Array<Record<string, unknown>> }).materials)
      : [];
    const match = materials.find((row) => String(row.id ?? "") === materialId);
    const assetPath = typeof match?.asset_path === "string" ? match.asset_path.trim() : "";
    if (!match || !assetPath) {
      return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
    }
    if (!assetPath.startsWith("marketing/") || assetPath.includes("..")) {
      return NextResponse.json({ error: "unsafe_path" }, { status: 400, headers: NO_STORE });
    }

    const { data, error } = await supabase.storage
      .from(MARKETING_MATERIALS_STORAGE.bucket)
      .createSignedUrl(assetPath, MARKETING_MATERIALS_SIGNED_URL_TTL_SECONDS);
    if (error || !data?.signedUrl) {
      return NextResponse.json({ error: "signed_download_failed" }, { status: 500, headers: NO_STORE });
    }

    return NextResponse.json(
      {
        found: true,
        signed_url: data.signedUrl,
        ttl_seconds: MARKETING_MATERIALS_SIGNED_URL_TTL_SECONDS,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "download_failed" }, { status: 500, headers: NO_STORE });
  }
}
