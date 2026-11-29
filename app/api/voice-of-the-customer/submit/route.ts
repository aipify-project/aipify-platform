import { NextResponse } from "next/server";
import {
  FEEDBACK_PRIORITIES,
  FEEDBACK_TYPES,
  type FeedbackPriority,
  type FeedbackType,
} from "@/lib/voice-of-the-customer/constants";
import { createClient } from "@/lib/supabase/server";

function asRecord(raw: unknown): Record<string, unknown> | null {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : null;
}

function sanitizePagePath(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) return "";
  // Never send query/hash (tokens, secrets, PII in params).
  const pathOnly = raw.trim().split("?")[0]?.split("#")[0] ?? "";
  if (!pathOnly.startsWith("/")) return "";
  return pathOnly.slice(0, 500);
}

export async function POST(request: Request) {
  try {
    const body = asRecord(await request.json());
    if (!body) {
      return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    if (!title) {
      return NextResponse.json({ ok: false, error: "title_required" }, { status: 400 });
    }
    if (!description) {
      return NextResponse.json({ ok: false, error: "description_required" }, { status: 400 });
    }

    const feedbackTypeRaw =
      typeof body.feedback_type === "string" ? body.feedback_type : "general_feedback";
    const priorityRaw = typeof body.priority === "string" ? body.priority : "medium";
    if (!FEEDBACK_TYPES.includes(feedbackTypeRaw as FeedbackType)) {
      return NextResponse.json({ ok: false, error: "invalid_type" }, { status: 400 });
    }
    if (!FEEDBACK_PRIORITIES.includes(priorityRaw as FeedbackPriority)) {
      return NextResponse.json({ ok: false, error: "invalid_priority" }, { status: 400 });
    }

    const includeContext = body.include_context !== false;
    const pageUrl = includeContext ? sanitizePagePath(body.page_url) : "";
    const browserInfo =
      includeContext && typeof body.browser_info === "string"
        ? body.browser_info.slice(0, 200)
        : "";
    const deviceType =
      includeContext && typeof body.device_type === "string"
        ? body.device_type.slice(0, 40)
        : "";

    const payload = {
      feedback_type: feedbackTypeRaw,
      title: title.slice(0, 200),
      description: description.slice(0, 8000),
      priority: priorityRaw,
      wants_response: body.wants_response === true,
      page_url: pageUrl,
      browser_info: browserInfo,
      device_type: deviceType,
    };

    const { data, error } = await supabase.rpc("submit_voc_feedback", { p_payload: payload });
    if (error) {
      const message = error.message || "";
      const code = /not authorized/i.test(message)
        ? "tenant_unavailable"
        : /foreign key|companies/i.test(message)
          ? "persist_failed"
          : "submit_failed";
      return NextResponse.json({ ok: false, error: code }, { status: 400 });
    }

    const result = asRecord(data);
    if (!result || result.ok !== true || !result.id) {
      return NextResponse.json({ ok: false, error: "persist_unconfirmed" }, { status: 502 });
    }

    return NextResponse.json({
      ok: true,
      id: result.id,
      customer_status: result.customer_status ?? "received",
      acknowledgement: true,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "submission_failed" }, { status: 500 });
  }
}
