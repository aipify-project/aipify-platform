import { NextResponse } from "next/server";
import { callCspRpc, failClosedJson } from "@/lib/certified-sales-partner";
import { requireApprovedCspOperationalApiAccess } from "@/lib/certified-sales-partner/seller-operational-access";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET() {
  try {
    const gate = await requireApprovedCspOperationalApiAccess();
    if (!gate.ok) return gate.response;

    const result = await callCspRpc(gate.access.supabase, "mm_list_favorites");
    if (!result.ready) {
      const closed = failClosedJson(result);
      return NextResponse.json(closed.body, { status: closed.status, headers: NO_STORE });
    }
    return NextResponse.json(result.data ?? { found: true, material_ids: [] }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "favorites_load_failed" }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: Request) {
  try {
    const gate = await requireApprovedCspOperationalApiAccess();
    if (!gate.ok) return gate.response;

    const body = (await request.json().catch(() => null)) as {
      material_id?: string;
      favorite?: boolean;
    } | null;

    const materialId = typeof body?.material_id === "string" ? body.material_id.trim() : "";
    if (!materialId) {
      return NextResponse.json({ error: "material_id_required" }, { status: 400, headers: NO_STORE });
    }

    const result = await callCspRpc(gate.access.supabase, "mm_toggle_favorite", {
      p_material_id: materialId,
      p_favorite: body?.favorite !== false,
    });
    if (!result.ready) {
      const closed = failClosedJson(result);
      return NextResponse.json(closed.body, { status: closed.status, headers: NO_STORE });
    }
    return NextResponse.json(result.data, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "favorites_write_failed" }, { status: 500, headers: NO_STORE });
  }
}
