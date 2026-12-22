import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    const { data, error } = await supabase.rpc("update_knowledge_gap_status", {
      p_gap_id: id,
      p_status: "dismissed",
    });
    if (error) return NextResponse.json({ error: "dismiss_failed" }, { status: 400 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "dismiss_failed" }, { status: 500 });
  }
}
