/**
 * Privileged robot/job controls — design + disabled endpoint contract only.
 * Never mutates live job state. Requires role + confirmation + audit when enabled later.
 */

export const PRIVILEGED_CONTROL_ACTIONS = [
  "pause",
  "resume",
  "cancel",
  "replay",
] as const;

export type PrivilegedControlAction = (typeof PRIVILEGED_CONTROL_ACTIONS)[number];

export type PrivilegedControlDesign = {
  action: PrivilegedControlAction;
  enabled: false;
  confirmationRequired: true;
  auditRequired: true;
  roleGateRequired: true;
  mutatesLiveJobState: false;
  endpointPath: string;
  failureReason: "controls_disabled_until_owner_yes";
};

export const PRIVILEGED_CONTROL_DESIGNS: readonly PrivilegedControlDesign[] =
  PRIVILEGED_CONTROL_ACTIONS.map((action) => ({
    action,
    enabled: false as const,
    confirmationRequired: true as const,
    auditRequired: true as const,
    roleGateRequired: true as const,
    mutatesLiveJobState: false as const,
    endpointPath: `/api/platform/control-center/jobs/${action}`,
    failureReason: "controls_disabled_until_owner_yes" as const,
  }));

export type PrivilegedControlAttemptResult = {
  ok: false;
  action: PrivilegedControlAction;
  reason: "controls_disabled_until_owner_yes";
  mutatesLiveJobState: false;
};

/** Disabled endpoint handler — always fail-closed. */
export function attemptPrivilegedControl(
  action: PrivilegedControlAction,
): PrivilegedControlAttemptResult {
  return {
    ok: false,
    action,
    reason: "controls_disabled_until_owner_yes",
    mutatesLiveJobState: false,
  };
}
