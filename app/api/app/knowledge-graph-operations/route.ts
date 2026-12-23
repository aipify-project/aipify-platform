import { NextResponse } from "next/server";
import { getKnowledgeGraphCenter, parseKnowledgeGraphCenter } from "@/lib/knowledge-graph-operations";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });
    }
    const url = new URL(request.url);
    const data = await getKnowledgeGraphCenter(supabase, url.searchParams.get("section") ?? undefined);
    return NextResponse.json(parseKnowledgeGraphCenter(data) ?? { found: false });
  } catch {
    return NextResponse.json({ error: "read_failed", error_code: "read_failed" }, { status: 500 });
  }
}
