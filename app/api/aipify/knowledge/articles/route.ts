import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    const body = await request.json();
    const { data, error } = await supabase.rpc("upsert_knowledge_article", { p_patch: body });
    if (error) return NextResponse.json({ error: "save_failed" }, { status: 400 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  return POST(request);
}
