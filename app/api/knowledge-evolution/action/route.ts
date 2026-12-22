import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    const payload = await request.json();
    const { data, error } = await supabase.rpc("process_knowledge_evolution_action", {
      p_payload: payload,
    });
    if (error) return NextResponse.json({ error: "save_failed" }, { status: 400 });
    return NextResponse.json(data ?? { ok: true });
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
}
