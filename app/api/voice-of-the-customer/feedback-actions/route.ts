import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { VOC_REPLY_ACTION } from "@/lib/voice-of-the-customer/reply-notification-contract";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Feature owner: PLATFORM ADMIN (thin) + Core VoC RPC.
 * Never return SQL identifiers as primary UI copy.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body.action !== "string" || !body.action.trim()) {
      return NextResponse.json(
        { ok: false, error: "action_required" },
        { status: 400, headers: NO_STORE },
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "unauthorized" },
        { status: 401, headers: NO_STORE },
      );
    }

    if (body.action === VOC_REPLY_ACTION) {
      const reply =
        typeof body.reply_text === "string" ? body.reply_text.trim().slice(0, 8000) : "";
      if (!reply) {
        return NextResponse.json(
          { ok: false, error: "reply_text_required" },
          { status: 400, headers: NO_STORE },
        );
      }
      body.reply_text = reply;
    }

    const { data, error } = await supabase.rpc("record_voc_feedback_action", { p_payload: body });
    if (error) {
      const message = error.message || "action_failed";
      const replyUnavailable =
        body.action === VOC_REPLY_ACTION &&
        /reply_text|column|unknown action|does not exist|reply_customer/i.test(message);
      return NextResponse.json(
        {
          ok: false,
          error: replyUnavailable ? "reply_persistence_unavailable" : message,
        },
        { status: 400, headers: NO_STORE },
      );
    }

    const row =
      data && typeof data === "object" && !Array.isArray(data)
        ? (data as Record<string, unknown>)
        : null;
    return NextResponse.json(
      {
        ok: true,
        ...(row ?? {}),
      },
      { status: 200, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "action_failed" },
      { status: 500, headers: NO_STORE },
    );
  }
}
