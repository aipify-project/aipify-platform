import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data, error } = await supabase.rpc("get_aipify_companion_scheduling_advisor_bundle");
    if (error) return NextResponse.json({ found: false, error: "partners_workforce-scheduling_advisor_read_failed" }, { status: 400 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "partners_workforce-scheduling_advisor_failed" }, { status: 500 });
  }
}
