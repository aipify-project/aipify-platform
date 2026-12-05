import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { KnowledgeCategoryNode } from "@/lib/platform-knowledge-evolution/admin/category-registry";

/**
 * Read Core category tree (list_platform_knowledge_categories).
 * Write via POST upsert / DELETE archive — platform admin only (RPC gated).
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data, error } = await supabase.rpc("list_platform_knowledge_categories", {
      p_include_archived: false,
    });
    if (error) {
      return NextResponse.json(
        { error: "categories_unavailable", persistence: "bootstrap_session", nodes: [] },
        { status: 200 },
      );
    }
    const rows = Array.isArray(data) ? data : [];
    const nodes: KnowledgeCategoryNode[] = rows.map((row) => {
      const rec = row && typeof row === "object" ? (row as Record<string, unknown>) : {};
      return {
        key: String(rec.category_key ?? rec.key ?? ""),
        label: String(rec.label ?? rec.category_key ?? ""),
        parentKey: rec.parent_key == null ? null : String(rec.parent_key),
        archived: Boolean(rec.archived_at),
        sortOrder: Number(rec.sort_order ?? 100),
      };
    }).filter((node) => node.key);

    return NextResponse.json({
      persistence: "core",
      nodes,
    });
  } catch {
    return NextResponse.json({ error: "categories_failed" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await request.json()) as {
      category_key?: string;
      label?: string;
      parent_key?: string | null;
      sort_order?: number;
    };
    const { data, error } = await supabase.rpc("upsert_platform_knowledge_category", {
      p_category_key: body.category_key ?? "",
      p_label: body.label ?? "",
      p_parent_key: body.parent_key ?? null,
      p_sort_order: body.sort_order ?? 100,
    });
    if (error) {
      return NextResponse.json({ error: error.message || "upsert_failed" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, result: data });
  } catch {
    return NextResponse.json({ error: "upsert_failed" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await request.json()) as { category_key?: string };
    const { data, error } = await supabase.rpc("archive_platform_knowledge_category", {
      p_category_key: body.category_key ?? "",
    });
    if (error) {
      return NextResponse.json({ error: error.message || "archive_failed" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, result: data });
  } catch {
    return NextResponse.json({ error: "archive_failed" }, { status: 500 });
  }
}
