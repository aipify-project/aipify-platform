import { NextResponse } from "next/server";
import { parseSupportRequestItem, parseSupportRequestList } from "@/lib/app-portal/support-requests";
import { supportRpcJsonError } from "@/lib/app-portal/support-requests/rpc-error-response";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const { data, error } = await supabase.rpc("list_app_portal_support_requests", {
      p_category: searchParams.get("category") || null,
      p_status: searchParams.get("status") || null,
      p_priority: searchParams.get("priority") || null,
      p_search: searchParams.get("search") || null,
    });
    if (error) return supportRpcJsonError(error.message, "read_failed");
    return NextResponse.json(parseSupportRequestList(data));
  } catch {
    return NextResponse.json({ error: "read_failed", error_code: "read_failed" }, { status: 500 });
  }
}

type CreateBody = {
  title?: string;
  description?: string;
  category?: string;
  priority?: string;
  related_module?: string;
};

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized", error_code: "unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as CreateBody;
    if (!body.title?.trim()) {
      return NextResponse.json({ error: "title_required", error_code: "title_required" }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("create_app_portal_support_request", {
      p_title: body.title,
      p_description: body.description ?? "",
      p_category: body.category ?? "general",
      p_priority: body.priority ?? "medium",
      p_related_module: body.related_module ?? null,
    });
    if (error) return supportRpcJsonError(error.message, "create_failed");
    const item = parseSupportRequestItem(data);
    return NextResponse.json({ created: true, request: item });
  } catch {
    return NextResponse.json({ error: "create_failed", error_code: "create_failed" }, { status: 500 });
  }
}
