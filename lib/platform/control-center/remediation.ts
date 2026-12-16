/**
 * Actionable remediation + scoped operational controls (Agent 3).
 * Pause/resume/retry/cancel remain fail-closed until owner YES.
 */

import {
  PRIVILEGED_CONTROL_DESIGNS,
  attemptPrivilegedControl,
  type PrivilegedControlAction,
} from "./privileged-controls";
import type { OperationalTelemetryServiceRow } from "./operational-telemetry";

export const CONTROL_CENTER_REMEDIATION_VERSION = "1.0.0" as const;

export type RemediationAction = {
  id: string;
  serviceId: string;
  title: string;
  effort: "low" | "moderate" | "high";
  privilegedAction: PrivilegedControlAction | null;
  available: boolean;
  reasonIfBlocked: string | null;
  href: string;
};

export function buildRemediationActions(
  services: readonly OperationalTelemetryServiceRow[],
): readonly RemediationAction[] {
  const actions: RemediationAction[] = [];
  for (const svc of services) {
    if (svc.observation === "off" || svc.observation === "unverified") {
      actions.push({
        id: `review_${svc.id}`,
        serviceId: svc.id,
        title: `Review ${svc.id} configuration and evidence source`,
        effort: "moderate",
        privilegedAction: null,
        available: true,
        reasonIfBlocked: null,
        href:
          svc.id === "email"
            ? "/platform/communications/email-studio"
            : svc.id === "jobs"
              ? "/platform/control-center?tab=robots"
              : "/platform/control-center?tab=health",
      });
    }
    if (svc.id === "jobs" || svc.id === "email") {
      for (const design of PRIVILEGED_CONTROL_DESIGNS) {
        actions.push({
          id: `${svc.id}_${design.action}`,
          serviceId: svc.id,
          title: `${design.action} ${svc.id} work`,
          effort: "high",
          privilegedAction: design.action,
          available: false,
          reasonIfBlocked: design.failureReason,
          href: "/platform/control-center?tab=permissions",
        });
      }
    }
  }
  return actions;
}

export function attemptRemediationControl(action: PrivilegedControlAction) {
  return attemptPrivilegedControl(action);
}
