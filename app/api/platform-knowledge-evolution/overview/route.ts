import { NextRequest, NextResponse } from "next/server";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { parseKnowledgeEvolutionCenter } from "@/lib/platform-knowledge-evolution";
import { knowledgeEvolutionRpcClientError } from "@/lib/platform-knowledge-evolution/api-client-error";
import { createClient } from "@/lib/supabase/server";

function buildFilters(searchParams: URLSearchParams) {
  return {
    health_status: searchParams.get("health_status") ?? undefined,
    workflow_status: searchParams.get("workflow_status") ?? undefined,
    source: searchParams.get("source") ?? undefined,
    locale: searchParams.get("locale")?.trim() || undefined,
  };
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const filters = buildFilters(request.nextUrl.searchParams);
    if (filters.locale) {
      const mapped = matchCustomerActiveLocale(filters.locale);
      if (!mapped) {
        return NextResponse.json({ error: "missing_locale_copy" }, { status: 400 });
      }
      filters.locale = mapped;
    }
    const { data, error } = await supabase.rpc("get_knowledge_evolution_center", { p_filters: filters });
    if (error) {
      const mapped = knowledgeEvolutionRpcClientError(error, "load");
      return NextResponse.json({ error: mapped.code }, { status: mapped.status });
    }

    const parsed = parseKnowledgeEvolutionCenter(data);
    if (!parsed) return NextResponse.json({ error: "invalid_response" }, { status: 500 });

    if (request.nextUrl.searchParams.get("slim") === "1") {
      return NextResponse.json({ ...parsed, articles: [] });
    }

    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "load_failed" }, { status: 500 });
  }
}
