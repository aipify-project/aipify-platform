import { NextResponse } from "next/server";
import {
  evaluateSuperPortalDashboardAccess,
  type SuperPortalDashboardAccessEvaluation,
} from "@/lib/super-portal/dashboard-access";
import { NO_STORE_HEADERS } from "@/lib/super-portal/dashboard-access-constants";
import { parseSuperLanguageAdministration } from "@/lib/super-portal";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function mapLanguageAdministrationAccessDenied(
  evaluation: Extract<SuperPortalDashboardAccessEvaluation, { allowed: false }>,
): NextResponse {
  switch (evaluation.reason) {
    case "unauthenticated":
      return NextResponse.json(
        { error: "unauthorized", error_code: "unauthorized" },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    case "forbidden":
      return NextResponse.json(
        { error: "forbidden", error_code: "forbidden" },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    case "mfa_required":
      return NextResponse.json(
        { error: "mfa_required", error_code: "mfa_required" },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    case "recovery_required":
      return NextResponse.json(
        { error: "recovery_required", error_code: "recovery_required" },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    case "auth_guard_unavailable":
      return NextResponse.json(
        { error: "auth_guard_unavailable", error_code: "auth_guard_unavailable" },
        { status: 503, headers: NO_STORE_HEADERS },
      );
  }
}

export async function GET() {
  try {
    const supabase = await createClient();
    const access = await evaluateSuperPortalDashboardAccess(supabase);
    if (!access.allowed) {
      return mapLanguageAdministrationAccessDenied(access);
    }

    const { data, error } = await supabase.rpc("get_super_language_administration");
    if (error) {
      return NextResponse.json(
        { error: "forbidden", error_code: "forbidden" },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      { languages: parseSuperLanguageAdministration(data) },
      { headers: NO_STORE_HEADERS },
    );
  } catch {
    return NextResponse.json(
      { error: "read_failed", error_code: "read_failed" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const access = await evaluateSuperPortalDashboardAccess(supabase);
    if (!access.allowed) {
      return mapLanguageAdministrationAccessDenied(access);
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const { data, error } = await supabase.rpc("perform_super_language_administration_action", {
      p_payload: body,
    });
    if (error) {
      return NextResponse.json(
        { error: "action_failed", error_code: "action_failed" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    return NextResponse.json(data, { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      { error: "action_failed", error_code: "action_failed" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
