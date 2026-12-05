/**
 * Shared contract for Platform protected-action confirmation dialogs.
 * UI confirmation never replaces Core authorization.
 */

import type { AipifyStatusIconId } from "@/lib/design/icons/status-icons";

export type ProtectedActionRisk = "standard" | "elevated" | "critical";

export type ProtectedActionConfirmationRequest = {
  /** Stable machine id for the action being confirmed */
  actionId: string;
  title: string;
  organization: string;
  environment: string;
  currentState: string;
  expectedState: string;
  consequences: string;
  requiredPermissions: string;
  confirmLabel: string;
  cancelLabel: string;
  risk: ProtectedActionRisk;
  /** Semantic status icon id from the shared registry */
  iconId: AipifyStatusIconId;
  /**
   * When true, confirm is emphasized as immediate emergency control
   * (still requires explicit click — no delay timers).
   */
  emergencyAccessible?: boolean;
};

export function iconIdForProtectedRisk(risk: ProtectedActionRisk): AipifyStatusIconId {
  if (risk === "critical") return "status.blocked";
  if (risk === "elevated") return "status.attention";
  return "status.pending";
}
