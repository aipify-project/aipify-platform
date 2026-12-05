import { NextResponse } from "next/server";
import { parseKnowledgeEvolutionCenter } from "@/lib/platform-knowledge-evolution";
import { knowledgeEvolutionRpcClientError } from "@/lib/platform-knowledge-evolution/api-client-error";
import { createClient } from "@/lib/supabase/server";

/**
 * Platform admin only — articles pending audience classification.
 * Empty audiences remain fail-closed for Kompis retrieval.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data, error } = await supabase.rpc(
      "list_knowledge_evolution_audience_classification_queue",
    );
    if (error) {
      const mapped = knowledgeEvolutionRpcClientError(error, "load");
      return NextResponse.json({ error: mapped.code }, { status: mapped.status });
    }

    const items =
      data && typeof data === "object" && Array.isArray((data as { items?: unknown }).items)
        ? (data as { items: unknown[] }).items
        : [];
    const policy =
      data && typeof data === "object" && (data as { policy?: unknown }).policy
        ? (data as { policy: unknown }).policy
        : {
            auto_grant_all_audiences: false,
            empty_audiences_kec_retrieval: "fail_closed",
          };

    return NextResponse.json({
      items,
      policy,
      // Reuse article parser shape when possible via center stub
      centerHint: parseKnowledgeEvolutionCenter({
        principle: "Classify audiences before Kompis retrieval.",
        filters: {},
        overview: {
          knowledge_articles: items.length,
          suggested_improvements: 0,
          pending_reviews: items.length,
          recently_updated: 0,
          knowledge_gaps: 0,
          learning_opportunities: 0,
        },
        articles: items,
        gaps: [],
        suggestions: [],
        recommendations: [],
        analytics: {
          most_viewed: [],
          highest_rated: [],
          lowest_rated: [],
          most_requested_topics: [],
          resolution_contribution_rate: 0,
        },
        audit: [],
      }),
    });
  } catch {
    return NextResponse.json({ error: "load_failed" }, { status: 500 });
  }
}
