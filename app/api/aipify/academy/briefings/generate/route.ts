import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { parseAcademyBriefingResult } from "@/lib/aipify/academy/parse";
import { isMissingAcademyRpcError } from "@/lib/aipify/academy/legacy-rpc";

export async function POST() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { data, error } = await supabase.rpc("generate_academy_briefing");
    if (error) {
      const status = isMissingAcademyRpcError(error.message) ? 503 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }
    return NextResponse.json(parseAcademyBriefingResult(data));
  } catch {
    return NextResponse.json({ error: "Failed to generate academy briefing" }, { status: 500 });
  }
}
