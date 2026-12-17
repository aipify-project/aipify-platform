"use client";

import { type ReactNode } from "react";
import { usePortalAuthGuard } from "@/lib/auth/use-portal-auth-guard";

type CustomerPortalGuardProps = {
  loadingLabel: string;
  children: ReactNode;
};

/**
 * Client session guard for Customer APP.
 * Server layout already authenticated the request — never blank the SSR shell with a
 * full-page loader while `/api/auth/session` probes (cold tab / after login).
 * Redirect only when the probe proves unauthenticated.
 */
export default function CustomerPortalGuard({
  loadingLabel: _loadingLabel,
  children,
}: CustomerPortalGuardProps) {
  const { checking, authenticated } = usePortalAuthGuard({
    loginPath: "/login",
    nextPath: "/app/command-center",
  });

  // Confirmed unauthenticated → redirect in progress (hook). Avoid empty flash of loader.
  if (!checking && !authenticated) {
    return null;
  }

  return children;
}
