import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function sendApprovedError(code: string, status: number) {
  return NextResponse.json({ error: code, error_code: code }, { status });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });

    const body = (await request.json()) as { draft_id?: string; approve_first?: boolean };

    if (!body.draft_id) {
      return sendApprovedError("draft_required", 400);
    }

    if (body.approve_first) {
      const { error: approveError } = await supabase.rpc("approve_support_email_draft", {
        p_draft_id: body.draft_id,
      });
      if (approveError) return sendApprovedError("approve_failed", 400);
    }

    const { data, error } = await supabase.rpc("send_approved_support_email", {
      p_draft_id: body.draft_id,
    });

    if (error) return sendApprovedError("send_failed", 400);
    return NextResponse.json(data);
  } catch {
    return sendApprovedError("send_failed", 500);
  }
}
