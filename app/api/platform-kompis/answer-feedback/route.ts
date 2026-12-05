import { NextRequest, NextResponse } from "next/server";
import { resolvePlatformKompisAskAccess } from "@/lib/platform-kompis/resolve-ask-access";
import { isPlatformAdminKompisWorkspace } from "@/lib/platform-kompis/platform-admin-answer-policy";
import type { PlatformKompisWorkspace } from "@/lib/platform-kompis/scope";
import { createClient } from "@/lib/supabase/server";

function asWorkspace(value: unknown): PlatformKompisWorkspace {
  switch (value) {
    case "platform":
    case "support":
    case "app":
    case "growth_partner":
    case "merchant_sales_partner":
    case "public":
      return value;
    default:
      return "platform";
  }
}

/**
 * Platform Admin feedback endpoint.
 * Persistence requires a sealed protected SQL YES pack — until then return an
 * honest disabled state. Never fake successful Core writes. Never accept APP
 * customer workspace feedback on this route.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const requestedWorkspace = asWorkspace(body.workspace);
    const access = await resolvePlatformKompisAskAccess({
      supabase,
      requestedWorkspace,
    });
    if (!access.ok) {
      return NextResponse.json({ ok: false, error: access.error }, { status: access.status });
    }
    if (!isPlatformAdminKompisWorkspace(access.workspace)) {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const messageId = typeof body.messageId === "string" ? body.messageId.trim() : "";
    const feedbackType = body.feedbackType === "not_helpful" ? "not_helpful" : "helpful";
    if (!messageId) {
      return NextResponse.json({ ok: false, error: "invalid_message" }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      recorded: false,
      persistence: "disabled",
      feedbackType,
      messageId,
      reason: "YES_PLATFORM_KOMPIS_ANSWER_FEEDBACK_V1_REQUIRED",
    });
  } catch {
    return NextResponse.json({ ok: false, error: "failed" }, { status: 500 });
  }
}
