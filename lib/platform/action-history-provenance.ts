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

/** Demo action_keys inserted by the same seed migration. */
export const ACTION_HISTORY_DEMO_ACTION_KEYS = [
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
