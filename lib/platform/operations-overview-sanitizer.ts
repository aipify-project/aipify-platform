/**
 * Strip confirmed fixture / lifetime-aggregate fields from Operations Overview
 * briefing inputs so usage_statistics seed totals are not shown as live facts.
 *
 * Does not delete Core data — projection-only for operational UI honesty.
 */

import type { PlatformDashboardSnapshot } from "@/lib/platform/ai-dashboard";

/** Fields sourced from lifetime usage_statistics / non-scoped aggregates in snapshot RPC. */
const FIXTURE_PRONE_SNAPSHOT_FIELDS = [
  "support_resolved",
  "new_ai_recommendations",
  "automations_triggered",
] as const;

export function sanitizeOperationalOverviewSnapshot(
  snapshot: PlatformDashboardSnapshot | null,
): PlatformDashboardSnapshot | null {
  if (!snapshot) return null;
  const next: PlatformDashboardSnapshot = { ...snapshot };
  for (const key of FIXTURE_PRONE_SNAPSHOT_FIELDS) {
    next[key] = 0;
  }
  return next;
}

/**
 * When health Core is unavailable, never claim "no incidents" from installation
 * status proxies in the snapshot.
 */
export function shouldSuppressNoIncidentsClaim(
  healthAvailable: boolean,
  snapshot: PlatformDashboardSnapshot | null,
): boolean {
  if (!healthAvailable) return true;
  if (!snapshot) return true;
  return false;
}
