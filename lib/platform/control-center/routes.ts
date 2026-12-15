/**
 * Consolidation decision: /platform/control-center is the canonical hub.
 * /platform/operations/master-engines remains as a deep-link → engines tab.
 */

import {
  CONTROL_CENTER_CANONICAL_PATH,
  CONTROL_CENTER_LEGACY_MASTER_ENGINES_PATH,
  controlCenterHref,
} from "./tabs";

export const CONTROL_CENTER_CONSOLIDATION = {
  canonicalPath: CONTROL_CENTER_CANONICAL_PATH,
  legacyMasterEnginesPath: CONTROL_CENTER_LEGACY_MASTER_ENGINES_PATH,
  legacyRedirectTarget: controlCenterHref("engines"),
  inventoryApiPath: "/api/platform/master-registry/inventory",
  duplicateNavAvoided: true,
  parallelDashboardForbidden: true,
  decision:
    "Retain Control Center as the single Enterprise ops hub. Master engines page redirects to Control Center engines tab; inventory API from #974 is reused unchanged.",
} as const;

export function resolveMasterEnginesRedirect(): string {
  return CONTROL_CENTER_CONSOLIDATION.legacyRedirectTarget;
}
