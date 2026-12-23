import { NextRequest, NextResponse } from "next/server";
import {
  buildKnowledgeCsvExport,
  type PlatformKnowledgeCsvKind,
} from "@/lib/platform-knowledge-evolution/csv-import";
import { loadKnowledgeAdminArticlesForKind } from "@/lib/platform-knowledge-evolution/admin/load-admin-catalog";
import { createClient } from "@/lib/supabase/server";

function parseKind(value: string | null): PlatformKnowledgeCsvKind | null {
  if (value === "faq" || value === "article") return value;
  return null;
}

/**
 * Export existing FAQ or article records as UTF-8 CSV (not the blank template).
 * Same authorized Core reader as Knowledge Center list/detail.
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const params = request.nextUrl.searchParams;
    const kind = parseKind(params.get("kind"));
    if (!kind) return NextResponse.json({ error: "invalid_kind" }, { status: 400 });

    const locale = params.get("locale");
    const categoryKey = params.get("category_key");
    const idsRaw = params.get("ids");
    const selectedIds = idsRaw
      ? idsRaw
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean)
      : [];
    const scope = selectedIds.length > 0 ? "selected" : "all_matching";

    const loaded = await loadKnowledgeAdminArticlesForKind({ supabase, kind });
    if (!loaded.articles) {
      return NextResponse.json({ error: "export_load_failed" }, { status: 500 });
    }

    const exported = buildKnowledgeCsvExport(loaded.articles, {
      kind,
      locale,
      categoryKey,
      selectedIds,
      scope,
    });

    if (exported.rowCount === 0) {
      return NextResponse.json(
        {
          error: "export_empty",
          kind: exported.kind,
          localeFilter: exported.localeFilter,
          categoryFilter: exported.categoryFilter,
          rowCount: 0,
        },
        { status: 404 },
      );
    }

    return new NextResponse(exported.csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${exported.fileName}"`,
        "X-Aipify-Export-Kind": exported.kind,
        "X-Aipify-Export-Row-Count": String(exported.rowCount),
        "X-Aipify-Export-Locale": exported.localeFilter,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "export_failed" }, { status: 500 });
  }
}
