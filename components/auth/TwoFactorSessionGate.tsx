"use client";

import { type ReactNode } from "react";
import { useTwoFactorSessionGate } from "@/lib/auth/use-two-factor-session-gate";

type TwoFactorSessionGateProps = {
  loadingLabel: string;
  children: ReactNode;
};

/**
 * MFA gate for APP shell.
 * Do not replace SSR/shell with a full-page loader while status is in flight —
 * that made #1087 server gains invisible. Redirect when policy requires MFA.
 */
export default function TwoFactorSessionGate({
  loadingLabel: _loadingLabel,
  children,
}: TwoFactorSessionGateProps) {
  useTwoFactorSessionGate();
  return children;
}
