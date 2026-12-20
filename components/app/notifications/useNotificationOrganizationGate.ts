"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { resolveAppPortalAccessMessageKey } from "@/lib/app-portal/access-state-messages";
import {
  isNotificationInboxReady,
  isNotificationOrganizationReady,
  resolveNotificationOrganizationKey,
  resolveStableNotificationRequestKey,
} from "@/lib/app/notifications/organization-context-gate";
import {
  parseAppOrganizationContext,
  type AppOrganizationContext,
} from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/client";

export { isNotificationInboxReady, isNotificationOrganizationReady, resolveNotificationOrganizationKey };

export async function fetchSellerApplicationNotificationAccess(): Promise<boolean> {
  try {
    const res = await fetch("/api/marketing/growth-partner-application-status", {
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { exists?: unknown };
    return body.exists === true;
  } catch {
    return false;
  }
}

export function useNotificationOrganizationGate() {
  const pathname = usePathname();
  const [context, setContext] = useState<AppOrganizationContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [sellerApplicationExists, setSellerApplicationExists] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const loadedPathRef = useRef<string | null>(null);

  const refresh = useCallback(async (): Promise<AppOrganizationContext | null> => {
    setLoading(true);
    setFetchFailed(false);
    try {
      const [res, sellerExists, authUserId] = await Promise.all([
        fetch("/api/app/organization-context", {
          cache: "no-store",
          signal: AbortSignal.timeout(20_000),
        }),
        fetchSellerApplicationNotificationAccess(),
        resolveNotificationAuthUserId(),
      ]);
      setSellerApplicationExists(sellerExists);
      setUserId(authUserId);
      if (!res.ok) {
        setFetchFailed(true);
        setContext(null);
        return null;
      }
      const parsed = parseAppOrganizationContext(await res.json());
      setContext(parsed);
      return parsed;
    } catch {
      setFetchFailed(true);
      setContext(null);
      setSellerApplicationExists(false);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (loadedPathRef.current === pathname) return;
    loadedPathRef.current = pathname;
    void refresh();
  }, [pathname, refresh]);

  const sellerReady = isNotificationInboxReady({
    context,
    sellerApplicationExists,
    userId,
  });
  const organizationKey =
    (context ? resolveNotificationOrganizationKey(context) : null) ??
    (sellerReady ? userId : null);
  const isReady = sellerReady;
  const organizationName = context?.workspace_name ?? context?.licensed_to ?? null;
  const accessMessageKey = fetchFailed
    ? "pageLoadError"
    : resolveAppPortalAccessMessageKey(context?.state ?? "organization_missing");

  return {
    context,
    loading,
    fetchFailed,
    isReady,
    organizationKey,
    organizationName,
    accessMessageKey,
    refresh,
  };
}

export async function resolveNotificationAuthUserId(): Promise<string | null> {
  try {
    const supabase = createClient();
    // Session from cookies — no Auth API round-trip (getUser() throws "Failed to fetch" offline).
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();
    if (error) return null;
    return session?.user?.id ?? null;
  } catch {
    return null;
  }
}

export function buildStableNotificationRequestKey(
  context: AppOrganizationContext | null,
  userId: string | null,
): string | null {
  return resolveStableNotificationRequestKey(context, userId);
}
