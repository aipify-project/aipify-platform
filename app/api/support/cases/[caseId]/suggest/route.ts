import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ caseId: string }> }
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    const { caseId } = await params;
    const { data, error } = await supabase.rpc("suggest_support_ai_response", { p_case_id: caseId });
    if (error) {
      return NextResponse.json(
        { error: "suggest_failed", error_code: "suggest_failed" },
        { status: 403 }
      );
    }
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "suggest_failed", error_code: "suggest_failed" },
      { status: 500 }
    );
  }
}
