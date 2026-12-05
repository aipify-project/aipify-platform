import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export const maxDuration = 60;

/**
 * Daily MRR/ARR snapshot capture (UTC day).
 * Requires Core capture RPC from Staging/Production snapshot YES.
 * CRON_SECRET only — no invented historical backfill.
 */
function authorizeCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  if (!authorizeCron(request)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc("capture_platform_finance_mrr_arr_daily_snapshot", {
      p_snapshot_date: null,
    });

    if (error) {
      const message = (error.message ?? "").toLowerCase();
      if (
        message.includes("could not find the function") ||
        message.includes("does not exist") ||
        error.code === "PGRST202" ||
        error.code === "42883"
      ) {
        return NextResponse.json({
          ok: false,
          error: "snapshot_capture_rpc_not_wired",
          note: "Apply Staging/Production MRR/ARR snapshot YES before scheduling matters.",
        });
      }
      return NextResponse.json({ ok: false, error: "snapshot_capture_failed" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, result: data });
  } catch {
    return NextResponse.json({ ok: false, error: "snapshot_capture_failed" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  return GET(request);
}
