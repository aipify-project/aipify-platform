import { NextResponse } from "next/server";
import { callCspRpc, failClosedJson } from "@/lib/certified-sales-partner";
import { isMarketingMaterialsStorageActivated } from "@/lib/marketing-materials/activation-gates";
import { MARKETING_MATERIALS_SIGNED_URL_TTL_SECONDS } from "@/lib/marketing-materials/constants";
import { MARKETING_MATERIALS_STORAGE } from "@/lib/marketing-materials/storage-contract";
import { requireApprovedCspOperationalApiAccess } from "@/lib/certified-sales-partner/seller-operational-access";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Seller — short-lived signed download for a published material asset path.
 * Never returns raw public paths. Draft/withdrawn materials are excluded by Core list.
 */
export async function POST(request: Request) {
  try {
    const gate = await requireApprovedCspOperationalApiAccess();
    if (!gate.ok) return gate.response;

    if (!isMarketingMaterialsStorageActivated()) {
      return NextResponse.json(
        { found: false, error: "storage_not_activated" },
        { status: 403, headers: NO_STORE },
      );
    }

    const body = (await request.json().catch(() => null)) as {
      material_id?: string;
      asset_path?: string;
    } | null;

    const materialId = typeof body?.material_id === "string" ? body.material_id.trim() : "";
    const assetPath = typeof body?.asset_path === "string" ? body.asset_path.trim() : "";
    if (!materialId || !assetPath) {
      return NextResponse.json({ error: "invalid_payload" }, { status: 400, headers: NO_STORE });
    }

    // Confirm material is in the seller-visible published set.
    const listed = await callCspRpc(gate.access.supabase, "csp_list_sales_materials", {
      p_include_unpublished: false,
    });
    if (!listed.ready) {
      const closed = failClosedJson(listed);
      return NextResponse.json(closed.body, { status: closed.status, headers: NO_STORE });
    }
    const materials = Array.isArray((listed.data as { materials?: unknown[] } | null)?.materials)
      ? ((listed.data as { materials: Array<Record<string, unknown>> }).materials)
      : [];
    const match = materials.find((row) => String(row.id ?? "") === materialId);
    if (!match) {
      return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
    }
    const listedPath = typeof match.asset_path === "string" ? match.asset_path : "";
    if (!listedPath || listedPath !== assetPath) {
      return NextResponse.json({ error: "path_mismatch" }, { status: 403, headers: NO_STORE });
    }

    // Only allow private bucket object paths (never arbitrary remote URLs).
    if (!assetPath.startsWith("marketing/") || assetPath.includes("..")) {
      return NextResponse.json({ error: "unsafe_path" }, { status: 400, headers: NO_STORE });
    }

    const { data, error } = await gate.access.supabase.storage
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
        expires_note: MARKETING_MATERIALS_STORAGE.note,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "download_failed" }, { status: 500, headers: NO_STORE });
  }
}
