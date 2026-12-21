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

export type ConfirmActionDialogLabels = {
  organization: string;
  environment: string;
  currentState: string;
  expectedState: string;
  consequences: string;
  requiredPermissions: string;
  working: string;
};

export type ConfirmActionDialogProps = {
  open: boolean;
  title: string;
  description: string;
  impact?: string;
  reversible?: string;
  organization?: string;
  environment?: string;
  currentState?: string;
  expectedState?: string;
  consequences?: string;
  requiredPermissions?: string;
  labels?: ConfirmActionDialogLabels;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

const FALLBACK_LABELS: ConfirmActionDialogLabels = {
  organization: "Organization",
  environment: "Environment",
  currentState: "Current state",
  expectedState: "Expected state",
  consequences: "Consequences",
  requiredPermissions: "Required permissions",
  working: "Working…",
};

export function ConfirmActionDialog({
  open,
  title,
  description,
  impact,
  reversible,
  organization,
  environment,
  currentState,
  expectedState,
  consequences,
  requiredPermissions,
  labels,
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
    organization: organization?.trim() || "—",
    environment: environment?.trim() || "—",
    currentState: currentState?.trim() || description,
    expectedState: expectedState?.trim() || impact || description,
    consequences:
      consequences?.trim() || [impact, reversible].filter(Boolean).join(" · ") || description,
    requiredPermissions: requiredPermissions?.trim() || "Platform admin",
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
      labels={labels ?? FALLBACK_LABELS}
    />
  );
}
