/**
 * Server-side gate: discovery / sync / source approval blocked while kill switch is on.
 * Emergency kill_switch_off remains allowed via state route.
 */

export function isPilotKillSwitchActive(centerPayload: unknown): boolean {
  if (!centerPayload || typeof centerPayload !== "object") return false;
  const settings = (centerPayload as { settings?: { kill_switch?: unknown } }).settings;
  return Boolean(settings?.kill_switch);
}

export const PILOT_KILL_SWITCH_BLOCKED_ACTIONS = new Set([
  "enable_discovery",
  "enable_read_only",
  "enable_shadow_mode",
  "pause",
  "disable",
  "approve_source",
]);
