import { NextResponse } from "next/server";
import { parsePlatformHealthOperationsCenter } from "@/lib/platform-health-operations-center";
import { createClient } from "@/lib/supabase/server";
import {
  projectOperationsHealthFromCenter,
  unavailableOperationsHealthProjection,
} from "@/lib/platform/operations-health-projection";

function isMissingRpc(error: { message?: string; code?: string } | null): boolean {
  const message = (error?.message ?? "").toLowerCase();
  return (
    message.includes("could not find the function") ||
    message.includes("does not exist") ||
    error?.code === "PGRST202" ||
    error?.code === "42883"
  );
}

function isUnauthorized(error: { message?: string } | null): boolean {
  const message = (error?.message ?? "").toLowerCase();
  return message.includes("not authorized") || message.includes("unauthorized");
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        {
          error: "Unauthorized",
          projection: unavailableOperationsHealthProjection("session_required", "unauthorized"),
        },
        { status: 401 },
      );
    }

    const { data, error } = await supabase.rpc("get_platform_health_operations_center");
    if (error) {
      if (isUnauthorized(error)) {
        return NextResponse.json(
          {
            error: "Forbidden",
            projection: unavailableOperationsHealthProjection("not_authorized", "unauthorized"),
          },
          { status: 403 },
        );
      }
      if (isMissingRpc(error)) {
        // Honest unavailable — no fabricated zero KPIs; HTTP 200 so UI can render shell
        return NextResponse.json({
          coreContractMissing: true,
          loadState: "unavailable",
          projection: unavailableOperationsHealthProjection(
            "health_center_rpc_missing",
            "unavailable",
          ),
        });
      }
      // Do not hard-fail the page on Core read errors — return projection for honest UI
      return NextResponse.json({
        error: error.message,
        loadState: "error",
        coreContractMissing: false,
        projection: unavailableOperationsHealthProjection("health_center_read_failed", "error"),
      });
    }

    const parsed = parsePlatformHealthOperationsCenter(data);
    if (!parsed) {
      return NextResponse.json({
        error: "Invalid response",
        loadState: "error",
        coreContractMissing: false,
        projection: unavailableOperationsHealthProjection("health_center_parse_failed", "error"),
      });
    }

    return NextResponse.json({
      ...parsed,
      loadState: "ready",
      projection: projectOperationsHealthFromCenter(parsed),
      coreContractMissing: false,
    });
  } catch {
    return NextResponse.json({
      error: "Failed to load platform health operations center",
      loadState: "error",
      projection: unavailableOperationsHealthProjection("health_center_exception", "error"),
    });
  }
}
