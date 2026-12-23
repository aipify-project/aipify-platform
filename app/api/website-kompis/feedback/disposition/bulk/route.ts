import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runFeedbackBulkDisposition } from "@/lib/website-kompis-feedback/disposition-server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const body = (await request.json().catch(() => null)) as {
      feedbackIds?: string[];
      action?: "rejected" | "duplicate";
      reason?: string;
      confirmation?: boolean;
    } | null;
    if (body?.confirmation !== true || (body.action !== "rejected" && body.action !== "duplicate")) {
      return NextResponse.json({ error: "confirmation_required", code: "confirmation_required" }, { status: 400 });
    }

    const result = await runFeedbackBulkDisposition(supabase, {
      feedbackIds: body.feedbackIds ?? [],
      action: body.action,
      reason: body.reason ?? "",
    });
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    return NextResponse.json({ error: "action_failed", error_code: "action_failed" }, { status: 400 });
  }
}
