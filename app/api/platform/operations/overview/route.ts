import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type {
  PlatformAdminSession,
  PlatformDashboardSnapshot,
} from "@/lib/platform/ai-dashboard";
import type { PlatformMetrics } from "@/lib/platform/types";
import {
  projectOperationsHealthFromRaw,
  unavailableOperationsHealthProjection,
  type OperationsHealthProjection,
} from "@/lib/platform/operations-health-projection";
import type { OperationsOverviewPayload } from "@/lib/platform/operations-overview";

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

const EMPTY_SNAPSHOT: PlatformDashboardSnapshot = {
  since: new Date().toISOString(),
  new_customers: 0,
  new_installations: 0,
  trials_ending_7d: 0,
  support_resolved: 0,
  escalated_cases: 0,
  waiting_human: 0,
  open_cases: 0,
  billing_events: 0,
  follow_up_customers: 0,
  system_incidents: 0,
  failed_automations: 0,
  system_warnings: 0,
  new_ai_recommendations: 0,
  automations_triggered: 0,
  revenue_events: 0,
};

/**
 * Server-side Operations Overview load.
 * Root-cause fix for client RPC load failures: auth + RBAC on server,
 * partial success when snapshot OR health is available, no invented KPIs.
 */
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
          loadState: "unauthorized",
          health: unavailableOperationsHealthProjection("session_required", "unauthorized"),
        },
        { status: 401 },
      );
    }

    const sessionResult = await supabase.rpc("record_platform_admin_login");
    const previousLogin =
      sessionResult.data && typeof sessionResult.data === "object"
        ? ((sessionResult.data as PlatformAdminSession).previous_login_at ?? null)
        : null;

    const [snapshotResult, metricsResult, healthResult] = await Promise.all([
      supabase.rpc("get_platform_dashboard_snapshot", { p_since: previousLogin }),
      supabase.rpc("get_platform_metrics"),
      supabase.rpc("get_platform_health_operations_center"),
    ]);

    // Fire-and-forget executive metric record — never block overview on it
    void supabase.rpc("record_executive_metric_snapshot");

    let snapshot: PlatformDashboardSnapshot | null = null;
    let snapshotState: OperationsOverviewPayload["snapshotState"] = "unavailable";
    let snapshotReason: string | null = null;

    if (snapshotResult.error) {
      if (isUnauthorized(snapshotResult.error)) {
        snapshotState = "unauthorized";
        snapshotReason = "not_authorized";
      } else if (isMissingRpc(snapshotResult.error)) {
        snapshotState = "unavailable";
        snapshotReason = "snapshot_rpc_missing";
      } else {
        snapshotState = "error";
        snapshotReason = "snapshot_read_failed";
      }
    } else if (snapshotResult.data && typeof snapshotResult.data === "object") {
      snapshot = {
        ...EMPTY_SNAPSHOT,
        ...(snapshotResult.data as object),
      } as PlatformDashboardSnapshot;
      snapshotState = "ready";
    } else {
      snapshotState = "unavailable";
      snapshotReason = "snapshot_empty";
    }

    let metrics: PlatformMetrics | null = null;
    let metricsState: OperationsOverviewPayload["metricsState"] = "unavailable";
    if (!metricsResult.error && metricsResult.data) {
      metrics = metricsResult.data as PlatformMetrics;
      metricsState = "ready";
    } else if (metricsResult.error && !isMissingRpc(metricsResult.error)) {
      metricsState = "error";
    }

    let health: OperationsHealthProjection;
    if (healthResult.error) {
      if (isUnauthorized(healthResult.error)) {
        health = unavailableOperationsHealthProjection("not_authorized", "unauthorized");
      } else if (isMissingRpc(healthResult.error)) {
        health = unavailableOperationsHealthProjection("health_center_rpc_missing", "unavailable");
      } else {
        health = unavailableOperationsHealthProjection("health_center_read_failed", "error");
      }
    } else {
      health = projectOperationsHealthFromRaw(healthResult.data);
    }

    const session: PlatformAdminSession =
      sessionResult.error || !sessionResult.data
        ? {
            admin_name: "",
            previous_login_at: null,
            last_login_at: new Date().toISOString(),
          }
        : (sessionResult.data as PlatformAdminSession);

    const healthUsable = health.state === "ready" || health.state === "partial";
    let loadState: OperationsOverviewPayload["loadState"];
    if (snapshotState === "unauthorized" && health.state === "unauthorized") {
      loadState = "unauthorized";
    } else if (snapshot && health.state === "ready") {
      loadState = "ready";
    } else if (snapshot || healthUsable) {
      loadState = "partial";
    } else if (snapshotState === "error" || health.state === "error") {
      loadState = "error";
    } else {
      loadState = "unavailable";
    }

    const payload: OperationsOverviewPayload = {
      session,
      snapshot,
      snapshotState,
      snapshotReason,
      metrics,
      metricsState,
      health,
      loadState,
    };

    if (loadState === "unauthorized") {
      return NextResponse.json(payload, { status: 403 });
    }

    return NextResponse.json(payload);
  } catch {
    return NextResponse.json(
      {
        error: "Failed to load operations overview",
        loadState: "error",
        health: unavailableOperationsHealthProjection("overview_exception", "error"),
      },
      { status: 500 },
    );
  }
}
