import { NextResponse } from "next/server";
import { parseKnowledgeEvolutionCenter } from "@/lib/knowledge-evolution-center";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    const { data, error } = await supabase.rpc("get_knowledge_evolution_center");
    if (error) return NextResponse.json({ error: "read_failed" }, { status: 400 });
    return NextResponse.json(parseKnowledgeEvolutionCenter(data));
  } catch {
    return NextResponse.json({ error: "read_failed" }, { status: 500 });
  }
}
