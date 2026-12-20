import { NextResponse } from "next/server";
import { parseAppPublishedKnowledgeArticle } from "@/lib/app-portal/published-knowledge";
import { isMissingPublishedKnowledgeContract } from "@/lib/app-portal/published-knowledge/rpc-error";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const locale = new URL(request.url).searchParams.get("locale") ?? "en";
    const { data, error } = await supabase.rpc("get_app_portal_published_knowledge_article", {
      p_article_ref: id,
      p_locale: locale,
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
    const parsed = parseAppPublishedKnowledgeArticle(data);
    if (!parsed) {
      return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
    }
    return NextResponse.json({ found: true, article: parsed }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "read_failed" }, { status: 500, headers: NO_STORE });
  }
}
