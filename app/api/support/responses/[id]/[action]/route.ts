import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function supportActionError(code: string, status: number) {
  return NextResponse.json({ error: code, error_code: code }, { status });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; action: string }> }
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    const { id, action } = await params;
    const body = action === "escalate" ? ((await request.json()) as { reason?: string }) : {};

    if (action === "approve") {
      const { data, error } = await supabase.rpc("approve_support_ai_response", { p_response_id: id });
      if (error) return supportActionError("action_failed", 403);
      return NextResponse.json(data);
    }
    if (action === "send") {
      const { data, error } = await supabase.rpc("send_support_reply", { p_response_id: id });
      if (error) return supportActionError("action_failed", 403);
      return NextResponse.json(data);
    }
    if (action === "escalate") {
      const { data, error } = await supabase.rpc("escalate_support_case", {
        p_case_id: id,
        p_reason: body.reason ?? null,
      });
      if (error) return supportActionError("action_failed", 403);
      return NextResponse.json(data);
    }
    if (action === "close") {
      const { data, error } = await supabase.rpc("close_organization_support_case", { p_case_id: id });
      if (error) return supportActionError("action_failed", 403);
      return NextResponse.json(data);
    }

    return supportActionError("invalid_action", 400);
  } catch {
    return supportActionError("action_failed", 500);
  }
}
