import { NextRequest, NextResponse } from "next/server";
import { parseKnowledgeEvolutionCenter } from "@/lib/platform-knowledge-evolution";
import { knowledgeEvolutionRpcClientError } from "@/lib/platform-knowledge-evolution/api-client-error";
import { listAuthoritativeEnabledLocalesForFaq } from "@/lib/platform-kompis/locale-contract";
import { createClient } from "@/lib/supabase/server";

/**
 * Inject authoritative locales on create_article.
 * V3 SQL rejects create without locales; clients must never invent the registry.
 */
function withServerSuppliedLocales(payload: Record<string, unknown>): Record<string, unknown> {
  if (payload.action !== "create_article") return payload;
  const locales = listAuthoritativeEnabledLocalesForFaq();
  return {
    ...payload,
    locales: [...locales],
  };
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const raw = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const payload = withServerSuppliedLocales(raw);
    const { data, error } = await supabase.rpc("record_knowledge_evolution_action", {
      p_payload: payload,
    });
    if (error) {
      const mapped = knowledgeEvolutionRpcClientError(error, "action");
      return NextResponse.json(
        { error: mapped.code, hint: mapped.hint ?? null },
        { status: mapped.status },
      );
    }

    const parsed = parseKnowledgeEvolutionCenter(data);
    if (!parsed) return NextResponse.json({ error: "invalid_response" }, { status: 500 });

    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "action_failed" }, { status: 500 });
  }
}
