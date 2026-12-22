import { NextResponse } from "next/server";
import { parseSupportRequestItem } from "@/lib/app-portal/support-requests";
import { supportRpcJsonError } from "@/lib/app-portal/support-requests/rpc-error-response";
import { createClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ id: string }> };

type ReopenBody = { reason?: string };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as ReopenBody;
    if (!body.reason?.trim()) {
      return NextResponse.json(
        { error: "reopen_reason_required", error_code: "reopen_reason_required" },
        { status: 400 },
      );
    }

    const { data, error } = await supabase.rpc("reopen_app_portal_support_request", {
      p_id: id,
      p_reason: body.reason.trim(),
    });

    if (error) return supportRpcJsonError(error.message, "reopen_failed");

    const item = parseSupportRequestItem(data);
    return NextResponse.json({ reopened: true, request: item });
  } catch {
    return NextResponse.json({ error: "reopen_failed", error_code: "reopen_failed" }, { status: 500 });
  }
}
