import { NextResponse } from "next/server";
import { parseSupportRequestDetail, parseSupportRequestItem } from "@/lib/app-portal/support-requests";
import { supportRpcJsonError } from "@/lib/app-portal/support-requests/rpc-error-response";
import { createClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase.rpc("get_app_portal_support_request", { p_id: id });
    if (error) return supportRpcJsonError(error.message, "read_failed");
    const parsed = parseSupportRequestDetail(data);
    if (!parsed.found) {
      return NextResponse.json({ error: "not_found", error_code: "not_found" }, { status: 404 });
    }
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "read_failed", error_code: "read_failed" }, { status: 500 });
  }
}

type PatchBody = {
  title?: string;
  description?: string;
  category?: string;
  priority?: string;
  status?: string;
  related_module?: string;
  internal_notes?: string;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as PatchBody;
    const { data, error } = await supabase.rpc("update_app_portal_support_request", {
      p_id: id,
      p_title: body.title ?? null,
      p_description: body.description ?? null,
      p_category: body.category ?? null,
      p_priority: body.priority ?? null,
      p_status: body.status ?? null,
      p_related_module: body.related_module ?? null,
      p_internal_notes: body.internal_notes ?? null,
    });
    if (error) return supportRpcJsonError(error.message, "update_failed");
    const item = parseSupportRequestItem(data);
    return NextResponse.json({ updated: true, request: item });
  } catch {
    return NextResponse.json({ error: "update_failed", error_code: "update_failed" }, { status: 500 });
  }
}
