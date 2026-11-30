import { NextResponse } from "next/server";
import {
  getPlatformSupportTicketTimelinePage,
  getPlatformSupportTicketsReadGateState,
  httpStatusForSupportTicketsReadDenial,
} from "@/lib/platform-portal/support-tickets-read-adapter";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

type RouteContext = { params: Promise<{ id: string }> };

function jsonError(
  error: string,
  status: number,
  extras: Record<string, unknown> = {},
) {
  return NextResponse.json(
    { error, ...getPlatformSupportTicketsReadGateState(), ...extras },
    { status, headers: NO_STORE },
  );
}

/**
 * Cursor page for Platform Support ticket timeline (load older).
 * Inactive until Core timeline RPC is applied for the bound environment.
 */
export async function GET(request: Request, context: RouteContext) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return jsonError("Unauthorized", 401, { code: "unauthorized" });
    }

    const { id } = await context.params;
    const url = new URL(request.url);
    const before = url.searchParams.get("before");
    const beforeId = url.searchParams.get("before_id");
    const limitRaw = url.searchParams.get("limit");
    const limit = limitRaw ? Number(limitRaw) : 100;

    const result = await getPlatformSupportTicketTimelinePage(supabase, {
      id,
      before,
      beforeId,
      limit: Number.isFinite(limit) ? limit : 100,
    });

    if (!result.ok) {
      return jsonError(result.message, httpStatusForSupportTicketsReadDenial(result.code), {
        code: result.code,
      });
    }

    return NextResponse.json(result, { headers: NO_STORE });
  } catch {
    return jsonError("Unable to load support ticket timeline.", 500, { code: "unknown" });
  }
}
