import { NextRequest, NextResponse } from "next/server";
import { knowledgeEvolutionRpcClientError } from "@/lib/platform-knowledge-evolution/api-client-error";
import {
  buildKnowledgeAdminListPage,
  normalizeKnowledgeAdminListPayload,
  parseCenterArticles,
  parseKnowledgeAdminListRequest,
} from "@/lib/platform-knowledge-evolution/admin/admin-list";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const { data: isAdmin, error: adminError } = await supabase.rpc("is_platform_admin");
    if (adminError || isAdmin !== true) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const parsedRequest = parseKnowledgeAdminListRequest(body);
    if (!parsedRequest) {
      return NextResponse.json({ error: "invalid_list_request" }, { status: 400 });
    }

    const listed = await supabase.rpc("list_platform_knowledge_admin_articles", {
      p_kind: parsedRequest.kind,
      p_filters: parsedRequest.filters,
      p_limit: parsedRequest.pageSize,
      p_offset: parsedRequest.page * parsedRequest.pageSize,
      p_ids_only: parsedRequest.idsOnly,
    });

    if (!listed.error && listed.data && typeof listed.data === "object") {
      const page = normalizeKnowledgeAdminListPayload(listed.data);
      if (!page) return NextResponse.json({ error: "invalid_response" }, { status: 500 });
      return NextResponse.json({ ok: true, persistence: "core_rpc", ...page });
    }
    if (listed.error) {
      const mapped = knowledgeEvolutionRpcClientError(listed.error, "load");
      if (mapped.code !== "rpc_unavailable") {
        return NextResponse.json({ error: mapped.code }, { status: mapped.status });
      }
    }

    const { data, error } = await supabase.rpc("get_knowledge_evolution_center", {
      p_filters: {},
    });
    if (error) {
      const mapped = knowledgeEvolutionRpcClientError(error, "load");
      return NextResponse.json({ error: mapped.code }, { status: mapped.status });
    }
    const articles = parseCenterArticles(data);
    if (!articles) return NextResponse.json({ error: "invalid_response" }, { status: 500 });

    return NextResponse.json({
      ok: true,
      persistence: "center_fallback",
      ...buildKnowledgeAdminListPage({ articles, request: parsedRequest }),
    });
  } catch {
    return NextResponse.json({ error: "list_failed" }, { status: 500 });
  }
}
