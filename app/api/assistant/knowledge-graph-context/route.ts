import { NextResponse } from "next/server";
import { getCompanionKnowledgeGraphContext } from "@/lib/knowledge-graph-operations";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });
    }
    const url = new URL(request.url);
    return NextResponse.json(
      await getCompanionKnowledgeGraphContext(
        supabase,
        url.searchParams.get("q") ?? undefined,
        url.searchParams.get("entity_id") ?? undefined,
      ),
    );
  } catch {
    return NextResponse.json({ error: "read_failed", error_code: "read_failed" }, { status: 500 });
  }
}
