/**
 * Provenance helpers for Platform Action history.
 * Seed fixtures from action_engine migration must not inflate operational totals.
 */

import type { PlatformAction } from "@/lib/platform/action-engine";

/** Known demo / seed customer names from `20260610350000_action_engine.sql`. */
export const ACTION_HISTORY_DEMO_CUSTOMER_NAMES = [
  "Nordic Retail AS",
  "Baltic Commerce",
] as const;

/**
 * Demo action_keys inserted by the same seed migration.
 * Includes retry_webhook (June 10 fixture) and Unonight / Aipify Group AS seed rows.
 */
export const ACTION_HISTORY_DEMO_ACTION_KEYS = [
  "retry_webhook",
  "enable_health_scan",
  "restart_automation",
  "pause_workflow",
  "reconnect_api",
  "clear_cache",
  "disable_integration",
  "workflow_update_failed",
] as const;

export type ActionHistoryProvenance = "operational" | "demo_seed" | "unknown";

export function classifyActionHistoryProvenance(
  action: Pick<PlatformAction, "action_key" | "customer_name" | "environment_type">,
): ActionHistoryProvenance {
  const customer = (action.customer_name ?? "").trim();
  if (
    (ACTION_HISTORY_DEMO_CUSTOMER_NAMES as readonly string[]).includes(customer) ||
    (ACTION_HISTORY_DEMO_ACTION_KEYS as readonly string[]).includes(action.action_key)
  ) {
    return "demo_seed";
  }
  if (action.environment_type === "internal" && !customer) {
    return "unknown";
  }
  return "operational";
}

export function isDemoSeedAction(action: PlatformAction): boolean {
  return classifyActionHistoryProvenance(action) === "demo_seed";
}

/** Operational view excludes confirmed demo/seed rows from primary totals. */
export function filterOperationalActions(
  actions: PlatformAction[],
  includeDemo: boolean,
): PlatformAction[] {
  if (includeDemo) return actions;
  return actions.filter((a) => !isDemoSeedAction(a));
}

export type ActionCenterOperationalMetrics = {
  pending: number;
  approved: number;
  followUp: number;
  executed: number;
};

/** Same projection for KPI cards and list filters — never mix dashboard RPC seed totals. */
export function computeActionCenterOperationalMetrics(
  actions: PlatformAction[],
): ActionCenterOperationalMetrics {
  const operational = filterOperationalActions(actions, false);
  return {
    pending: operational.filter((a) => a.status === "pending_approval").length,
    approved: operational.filter((a) => a.status === "approved").length,
    followUp: operational.filter((a) =>
      ["failed", "rolled_back", "rejected"].includes(a.status),
    ).length,
    executed: operational.filter((a) =>
      ["success", "partial_success", "verification_pending"].includes(a.status),
    ).length,
  };
}

export function filterActionsForCenterView(
  actions: PlatformAction[],
  view: "pending" | "approved" | "followup",
): PlatformAction[] {
  const operational = filterOperationalActions(actions, false);
  if (view === "pending") {
    return operational.filter((a) => a.status === "pending_approval");
  }
  if (view === "approved") {
    return operational.filter((a) => a.status === "approved");
  }
  return operational.filter((a) =>
    ["failed", "rolled_back", "rejected"].includes(a.status),
  );
}
