"use client";

/**
 * Compatibility wrapper — prefer AipifyProtectedActionDialog for new Platform work.
 * Maps the legacy ConfirmActionDialog shape onto the shared protected-action contract.
 */

import { AipifyProtectedActionDialog } from "@/components/shared/AipifyProtectedActionDialog";
import {
  iconIdForProtectedRisk,
  type ProtectedActionConfirmationRequest,
} from "@/lib/platform/protected-action-confirmation";

export type ConfirmActionDialogProps = {
  open: boolean;
  title: string;
  description: string;
  impact?: string;
  reversible?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmActionDialog({
  open,
  title,
  description,
  impact,
  reversible,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmActionDialogProps) {
  const risk = danger ? "critical" : "standard";
  const request: ProtectedActionConfirmationRequest = {
    actionId: "legacy_confirm",
    title,
    organization: "—",
    environment: "—",
    currentState: description,
    expectedState: impact ?? description,
    consequences: [impact, reversible].filter(Boolean).join(" · ") || description,
    requiredPermissions: "Platform admin",
    confirmLabel,
    cancelLabel,
    risk,
    iconId: iconIdForProtectedRisk(risk),
  };

  return (
    <AipifyProtectedActionDialog
      open={open}
      request={request}
      busy={busy}
      onConfirm={onConfirm}
      onCancel={onCancel}
      labels={{
        organization: "Organization",
        environment: "Environment",
        currentState: "Current state",
        expectedState: "Expected state",
        consequences: "Consequences",
        requiredPermissions: "Required permissions",
        working: "Working…",
      }}
    />
  );
}
