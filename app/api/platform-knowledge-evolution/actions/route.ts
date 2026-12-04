import { NextRequest, NextResponse } from "next/server";
import { parseKnowledgeEvolutionCenter } from "@/lib/platform-knowledge-evolution";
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
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    const parsed = parseKnowledgeEvolutionCenter(data);
    if (!parsed) return NextResponse.json({ error: "Invalid response" }, { status: 500 });

    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "Action failed" }, { status: 500 });
  }
}
