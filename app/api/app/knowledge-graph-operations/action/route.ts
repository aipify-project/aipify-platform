import { NextResponse } from "next/server";
import { performKnowledgeGraphAction } from "@/lib/knowledge-graph-operations";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });
    }
    const body = (await request.json()) as { action_type?: string; payload?: Record<string, unknown> };
    if (!body.action_type) {
      return NextResponse.json({ error: "action_type_required", error_code: "action_type_required" }, { status: 400 });
    }
    const result = await performKnowledgeGraphAction(supabase, body.action_type, body.payload ?? {});
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "action_failed", error_code: "action_failed" }, { status: 500 });
  }
}
