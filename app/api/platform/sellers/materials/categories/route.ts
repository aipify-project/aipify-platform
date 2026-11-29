import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { callCspRpc, failClosedJson } from "@/lib/certified-sales-partner";
import { isMarketingMaterialsWritesActivated } from "@/lib/marketing-materials/activation-gates";
import { MARKETING_MATERIALS_AIPIFY_PROGRAM_KEY } from "@/lib/marketing-materials/constants";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET() {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const result = await callCspRpc(supabase, "mm_list_categories", {
      p_program_key: MARKETING_MATERIALS_AIPIFY_PROGRAM_KEY,
    });
    if (!result.ready) {
      const closed = failClosedJson(result);
      return NextResponse.json(closed.body, { status: closed.status, headers: NO_STORE });
    }
    return NextResponse.json(result.data ?? { found: true, categories: [] }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "categories_load_failed" }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    if (!isMarketingMaterialsWritesActivated()) {
      return NextResponse.json(
        { found: false, error: "writers_not_activated" },
        { status: 403, headers: NO_STORE },
      );
    }

    const body = (await request.json().catch(() => null)) as {
      category_key?: string;
      title?: string;
      sort_order?: number;
      active?: boolean;
      program_key?: string;
    } | null;

    const categoryKey = typeof body?.category_key === "string" ? body.category_key.trim() : "";
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    if (!categoryKey || !title) {
      return NextResponse.json({ error: "invalid_payload" }, { status: 400, headers: NO_STORE });
    }

    const result = await callCspRpc(supabase, "mm_upsert_category", {
      p_category_key: categoryKey,
      p_title: title,
      p_sort_order: typeof body?.sort_order === "number" ? body.sort_order : 100,
      p_active: body?.active !== false,
      p_program_key:
        typeof body?.program_key === "string" && body.program_key.trim()
          ? body.program_key.trim()
          : MARKETING_MATERIALS_AIPIFY_PROGRAM_KEY,
    });
    if (!result.ready) {
      const closed = failClosedJson(result);
      return NextResponse.json(closed.body, { status: closed.status, headers: NO_STORE });
    }
    return NextResponse.json(result.data, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "categories_write_failed" }, { status: 500, headers: NO_STORE });
  }
}
