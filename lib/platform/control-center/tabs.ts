/**
 * Enterprise Control Center tabs (Agent 3 Operational Foundation V2).
 * Canonical hub: /platform/control-center?tab=
 */

export const CONTROL_CENTER_TABS = [
  "engines",
  "robots",
  "workflows",
  "integrations",
  "health",
  "costs",
  "permissions",
  "activity",
] as const;

export type ControlCenterTab = (typeof CONTROL_CENTER_TABS)[number];

export const CONTROL_CENTER_CANONICAL_PATH = "/platform/control-center" as const;
export const CONTROL_CENTER_LEGACY_MASTER_ENGINES_PATH =
  "/platform/operations/master-engines" as const;

export function parseControlCenterTab(raw: string | null | undefined): ControlCenterTab {
  if (raw && (CONTROL_CENTER_TABS as readonly string[]).includes(raw)) {
    return raw as ControlCenterTab;
  }
  return "engines";
}

export function controlCenterHref(tab: ControlCenterTab = "engines"): string {
  return `${CONTROL_CENTER_CANONICAL_PATH}?tab=${tab}`;
}
