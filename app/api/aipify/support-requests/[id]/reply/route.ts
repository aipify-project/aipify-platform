import { NextResponse } from "next/server";
import { parseSupportRequestDetail } from "@/lib/app-portal/support-requests";
import { assertCustomerReplyAllowed } from "@/lib/platform-portal/support-center/closed-ticket-customer-reply";
import { createClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ id: string }> };

type Body = {
  body?: string;
  idempotency_key?: string;
};

/**
 * Customer portal reply on an APP support request.
 * Core RPC `reply_app_portal_support_request` is live on Production/Staging.
 * APP get returns customer_visible messages (Production applied).
 * Email stays OFF; internal notes are never returned.
 */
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

    const payload = (await request.json()) as Body;
    const body = typeof payload.body === "string" ? payload.body.trim() : "";
    if (body.length < 1 || body.length > 5000) {
      return NextResponse.json({ error: "invalid_body", error_code: "invalid_body" }, { status: 400 });
    }

    const existing = await supabase.rpc("get_app_portal_support_request", { p_id: id });
    if (existing.error) {
      console.error("[support-reply-load]", {
        message: (existing.error.message ?? "").slice(0, 300),
        requestId: id,
      });
      return NextResponse.json({ error: "reply_unavailable", error_code: "reply_unavailable" }, { status: 400 });
    }
    const detail = parseSupportRequestDetail(existing.data);
    if (!detail.found) {
      return NextResponse.json({ error: "not_found", error_code: "not_found" }, { status: 404 });
    }
    const closed = assertCustomerReplyAllowed(detail.request?.status);
    if (!closed.ok) {
      return NextResponse.json(
        { error: closed.error, error_code: closed.error, requires_reopen: true },
        { status: 409 },
      );
    }

    const { data, error } = await supabase.rpc("reply_app_portal_support_request", {
      p_id: id,
      p_body: body,
      p_idempotency_key: payload.idempotency_key ?? null,
    });

    if (error) {
      const message = error.message ?? "";
      // Never expose raw Postgres / FK / table names to customers.
      console.error("[support-reply]", {
        code: (error as { code?: string }).code ?? null,
        message: message.slice(0, 300),
        requestId: id,
      });
      if (/function .* does not exist|could not find/i.test(message)) {
        return NextResponse.json({ error: "reply_unavailable", error_code: "reply_unavailable" }, { status: 503 });
      }
      if (/foreign key|author_user_id_fkey|violates foreign key/i.test(message)) {
        return NextResponse.json(
          { error: "reply_identity_blocked", error_code: "reply_identity_blocked" },
          { status: 409 },
        );
      }
      if (/case_closed/i.test(message)) {
        return NextResponse.json(
          { error: "case_closed", error_code: "case_closed", requires_reopen: true },
          { status: 409 },
        );
      }
      if (/access denied|unauthorized|not authenticated/i.test(message)) {
        return NextResponse.json({ error: "permission_denied", error_code: "permission_denied" }, { status: 403 });
      }
      return NextResponse.json({ error: "reply_failed", error_code: "reply_failed" }, { status: 400 });
    }

    return NextResponse.json({ ok: true, result: data });
  } catch {
    return NextResponse.json({ error: "reply_failed", error_code: "reply_failed" }, { status: 500 });
  }
}
