import { NextResponse } from "next/server";
import {
  mapVocSubmitError,
  parseVocSubmitBody,
} from "@/lib/voice-of-the-customer/submit-contract";
import { createClient } from "@/lib/supabase/server";

function asRecord(raw: unknown): Record<string, unknown> | null {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : null;
}

export async function POST(request: Request) {
  try {
    const body = asRecord(await request.json());
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    const includeContext = body?.include_context !== false;
    const parsed = parseVocSubmitBody({
      ...(body ?? {}),
      page_url: includeContext ? body?.page_url : "",
      browser_info: includeContext ? body?.browser_info : "",
      device_type: includeContext ? body?.device_type : "",
    });
    if (!parsed.ok) {
      return NextResponse.json({ ok: false, error: parsed.error }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("submit_voc_feedback", {
      p_payload: {
        feedback_type: parsed.payload.feedback_type,
        title: parsed.payload.title,
        description: parsed.payload.description,
        priority: parsed.payload.priority,
        wants_response: parsed.payload.wants_response,
        page_url: parsed.payload.page_url,
        browser_info: parsed.payload.browser_info,
        device_type: parsed.payload.device_type,
        idempotency_key: parsed.payload.idempotency_key,
      },
    });
    if (error) {
      console.error("[voc-submit]", {
        code: (error as { code?: string }).code ?? null,
        message: (error.message ?? "").slice(0, 300),
        userId: user.id,
      });
      return NextResponse.json(
        { ok: false, error: mapVocSubmitError(error.message) },
        { status: 400 },
      );
    }

    const result = asRecord(data);
    if (!result || result.ok !== true || !result.id) {
      return NextResponse.json({ ok: false, error: "unavailable" }, { status: 502 });
    }

    return NextResponse.json({
      ok: true,
      id: result.id,
      customer_status: result.customer_status ?? "received",
      acknowledgement: true,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "unavailable" }, { status: 500 });
  }
}
