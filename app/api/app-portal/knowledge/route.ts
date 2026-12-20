import { NextResponse } from "next/server";
import { parseAppPublishedKnowledgeList } from "@/lib/app-portal/published-knowledge";
import { isMissingPublishedKnowledgeContract } from "@/lib/app-portal/published-knowledge/rpc-error";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const { searchParams } = new URL(request.url);
    const locale = (searchParams.get("locale") ?? "en").trim().toLowerCase() || "en";
    const { data, error } = await supabase.rpc("list_app_portal_published_knowledge", {
      p_locale: locale,
      p_category: searchParams.get("category") || null,
      p_search: searchParams.get("search") || null,
      p_limit: Number(searchParams.get("limit") ?? 20),
      p_offset: Number(searchParams.get("offset") ?? 0),
    });
    if (error) {
      const message = error.message ?? "";
      const contractMissing = isMissingPublishedKnowledgeContract(message);
      const permissionDenied = /knowledge_permission_denied|permission denied|unauthorized/i.test(message);
      const errorCode = contractMissing
        ? "contract_missing"
        : permissionDenied
          ? "permission_denied"
          : "read_failed";
      return NextResponse.json(
        { error: errorCode, error_code: errorCode },
        { status: permissionDenied ? 403 : 503, headers: NO_STORE },
      );
    }
    return NextResponse.json(parseAppPublishedKnowledgeList(data), { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "read_failed" }, { status: 500, headers: NO_STORE });
  }
}
