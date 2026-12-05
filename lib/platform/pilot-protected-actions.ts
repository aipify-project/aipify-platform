import {
  iconIdForProtectedRisk,
  type ProtectedActionConfirmationRequest,
  type ProtectedActionRisk,
} from "@/lib/platform/protected-action-confirmation";

export type PilotProtectedActionId =
  | "enable_discovery"
  | "enable_read_only"
  | "enable_shadow_mode"
  | "pause"
  | "disable"
  | "kill_switch_on"
  | "kill_switch_off"
  | "run_discovery"
  | "run_sync"
  | "approve_source";

export type PilotProtectedActionCopy = {
  title: string;
  currentState: string;
  expectedState: string;
  consequences: string;
  confirmLabel: string;
};

export type PilotProtectedActionLabels = {
  cancel: string;
  organizationFallback: string;
  environment: string;
  requiredPermissions: string;
  requiredPermissionsCritical: string;
  actions: Record<PilotProtectedActionId, PilotProtectedActionCopy>;
};

const RISK: Record<PilotProtectedActionId, ProtectedActionRisk> = {
  enable_discovery: "elevated",
  enable_read_only: "elevated",
  enable_shadow_mode: "elevated",
  pause: "elevated",
  disable: "critical",
  kill_switch_on: "critical",
  kill_switch_off: "critical",
  run_discovery: "elevated",
  run_sync: "elevated",
  approve_source: "elevated",
};

export function buildPilotProtectedActionRequest(input: {
  actionId: PilotProtectedActionId;
  organizationName?: string | null;
  labels: PilotProtectedActionLabels;
}): ProtectedActionConfirmationRequest {
  const risk = RISK[input.actionId];
  const copy = input.labels.actions[input.actionId];
  return {
    actionId: input.actionId,
    title: copy.title,
    organization: input.organizationName?.trim() || input.labels.organizationFallback,
    environment: input.labels.environment,
    currentState: copy.currentState,
    expectedState: copy.expectedState,
    consequences: copy.consequences,
    requiredPermissions:
      risk === "critical"
        ? input.labels.requiredPermissionsCritical
        : input.labels.requiredPermissions,
    confirmLabel: copy.confirmLabel,
    cancelLabel: input.labels.cancel,
    risk,
    iconId: iconIdForProtectedRisk(risk),
    emergencyAccessible: input.actionId === "kill_switch_on",
  };
}
