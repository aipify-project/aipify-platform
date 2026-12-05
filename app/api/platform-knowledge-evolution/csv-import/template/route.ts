import { NextRequest, NextResponse } from "next/server";
import {
  buildKnowledgeCsvTemplate,
  knowledgeCsvTemplateFileName,
  type PlatformKnowledgeCsvKind,
} from "@/lib/platform-knowledge-evolution/csv-import";
import { createClient } from "@/lib/supabase/server";

function parseKind(value: string | null): PlatformKnowledgeCsvKind | null {
  if (value === "faq" || value === "article") return value;
  return null;
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const kind = parseKind(request.nextUrl.searchParams.get("kind"));
    if (!kind) {
      return NextResponse.json({ error: "invalid_kind" }, { status: 400 });
    }

    const body = buildKnowledgeCsvTemplate(kind);
    const fileName = knowledgeCsvTemplateFileName(kind);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "template_failed" }, { status: 500 });
  }
}
