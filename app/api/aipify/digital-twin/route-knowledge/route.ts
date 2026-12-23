import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { parseKnowledgeRouteResult } from "@/lib/aipify/digital-twin/parse";

export async function GET(req: NextRequest) {
  try {
    const topic = req.nextUrl.searchParams.get("topic");
    if (!topic) return NextResponse.json({ error: "topic_required", error_code: "topic_required" }, { status: 400 });
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });
    const { data, error } = await supabase.rpc("route_digital_twin_knowledge", { p_topic_key: topic });
    if (error) return NextResponse.json({ error: "read_failed", error_code: "read_failed" }, { status: 400 });
    return NextResponse.json(parseKnowledgeRouteResult(data));
  } catch {
    return NextResponse.json({ error: "read_failed", error_code: "read_failed" }, { status: 500 });
  }
}
