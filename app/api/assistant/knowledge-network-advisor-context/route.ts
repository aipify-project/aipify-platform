import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });
    }

    const url = new URL(request.url);
    const { data, error } = await supabase.rpc("get_companion_knowledge_network_advisor_context", {
      p_query: url.searchParams.get("query"),
    });
    if (error) {
      return NextResponse.json({ error: "read_failed", error_code: "read_failed" }, { status: 400 });
    }
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "read_failed", error_code: "read_failed" },
      { status: 500 }
    );
  }
}
