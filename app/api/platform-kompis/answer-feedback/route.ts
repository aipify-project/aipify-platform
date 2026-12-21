import { NextRequest, NextResponse } from "next/server";
import { resolvePlatformKompisAskAccess } from "@/lib/platform-kompis/resolve-ask-access";
import { isPlatformAdminKompisWorkspace } from "@/lib/platform-kompis/platform-admin-answer-policy";
import type { PlatformKompisWorkspace } from "@/lib/platform-kompis/scope";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

const NEGATIVE_REASONS = new Set([
  "incorrect",
  "incomplete",
  "outdated",
  "hard_to_understand",
  "wrong_language",
  "other",
]);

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

function isMissingRpcError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("could not find the function") ||
    lower.includes("function public.record_platform_kompis_answer_feedback") ||
    lower.includes("schema cache") ||
    (lower.includes("record_platform_kompis_answer_feedback") && lower.includes("does not exist"))
  );
}

/**
 * Platform Admin / Support Kompis feedback endpoint.
 * Persists via `record_platform_kompis_answer_feedback` when Core SQL is applied.
 * If the RPC is absent (e.g. Production before YES), returns honest persistence=disabled.
 * Never accepts APP customer workspace feedback on this route.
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
    const locale =
      (typeof body.locale === "string" && body.locale.trim()) || (await getLocale());
    const pathname =
      typeof body.pathname === "string"
        ? body.pathname
        : typeof body.routeContext === "string"
          ? body.routeContext
          : null;
    const rawReason = typeof body.negativeReason === "string" ? body.negativeReason.trim() : "";
    const negativeReason =
      feedbackType === "not_helpful" && NEGATIVE_REASONS.has(rawReason) ? rawReason : null;

    if (!messageId) {
      return NextResponse.json({ ok: false, error: "invalid_message" }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("record_platform_kompis_answer_feedback", {
      p_workspace: access.workspace,
      p_locale: locale,
      p_message_id: messageId,
      p_feedback_type: feedbackType,
      p_negative_reason: negativeReason,
      p_pathname: pathname,
    });

    if (error) {
      if (isMissingRpcError(error.message || "")) {
        return NextResponse.json({
          ok: true,
          recorded: false,
          persistence: "disabled",
          feedbackType,
          messageId,
          reason: "YES_PLATFORM_KOMPIS_ANSWER_FEEDBACK_V1_REQUIRED",
        });
      }
      return NextResponse.json({ ok: false, error: "failed" }, { status: 500 });
    }

    const result = (data ?? {}) as {
      ok?: boolean;
      recorded?: boolean;
      persistence?: string;
      id?: string;
      workspace?: string;
      error?: string;
    };

    if (result.ok === true && result.recorded === true && result.persistence === "enabled") {
      return NextResponse.json({
        ok: true,
        recorded: true,
        persistence: "enabled",
        feedbackType,
        messageId,
        id: result.id ?? null,
        workspace: result.workspace ?? access.workspace,
      });
    }

    if (result.error) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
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
