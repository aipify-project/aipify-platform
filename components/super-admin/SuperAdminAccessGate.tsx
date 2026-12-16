"use client";

import { type ReactNode } from "react";
import { useTwoFactorSessionGate } from "@/lib/auth/use-two-factor-session-gate";

type SuperAdminAccessGateProps = {
  loadingLabel: string;
  recoveryRequiredLabel: string;
  children: ReactNode;
};

/**
 * Super shell gate — Owner Policy V2.
 * Email OTP session is enough; Authenticator + recovery codes are optional.
 * Role enforcement remains server-side (super_admin).
 */
export default function SuperAdminAccessGate({
  loadingLabel,
  recoveryRequiredLabel,
  children,
}: SuperAdminAccessGateProps) {
  const { ready, blockedReason } = useTwoFactorSessionGate({
    requireEnabled: false,
  });

  if (blockedReason) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <p className="text-sm font-medium text-gray-600">{recoveryRequiredLabel}</p>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-indigo-600" />
          <p className="text-sm font-medium text-gray-600">{loadingLabel}</p>
        </div>
      </div>
    );
  }

  return children;
}
