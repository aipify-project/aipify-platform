"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { dispatchOperationalDataRefresh } from "@/lib/command-center/operational-refresh-events";
import {
  dedupeFetch,
  isCommandCenterRoute,
  POLL_INTERVAL_HIDDEN_BADGE_MS,
  POLL_INTERVAL_NOTIFICATIONS_MS,
  shouldPollNotifications,
  usePollingTask,
} from "@/lib/polling";
import type { PresenceNotification } from "@/lib/presence/notification-state";
import type { PresenceNotificationPreferences } from "@/lib/presence/notification-state";
import {
  detectNewNotificationIds,
  findLatestByEventType,
  findUnreadCompanionReplyReady,
  isNotificationUnread,
  parsePresenceNotificationFeed,
  playSoftBellChimeAsync,
  primeSoftBellAudio,
  shouldPlayInAppNotificationSound,
  type UnifiedNotificationCenterLabels,
} from "@/lib/presence/unified-notification-feed";
import { patchNotificationArchivedLocally, patchNotificationReadLocally } from "@/lib/app/notifications/inbox";
import { fetchNotificationPreferences } from "@/lib/app/notifications/load-notification-preferences";
import type { NotificationPreferencesStatus } from "@/lib/app/notifications/preferences-load-state";
import {
  canStartPreferencesLoad,
  nextPreferencesStatusOnManualRetry,
} from "@/lib/app/notifications/preferences-load-state";
import {
  isNotificationInboxReady,
  organizationTenantScopeKey,
} from "@/lib/app/notifications/organization-context-gate";
import {
  buildStableNotificationRequestKey,
  fetchSellerApplicationNotificationAccess,
  resolveNotificationAuthUserId,
} from "@/components/app/notifications/useNotificationOrganizationGate";
import { parseAppOrganizationContext } from "@/lib/tenant/resolve-app-organization-context";
import {
  applyActiveCompanionSeenSync,
} from "@/lib/presence/unified-notification-feed/companion-seen-sync";
import { getCompanionActiveSession } from "@/lib/presence/unified-notification-feed/companion-active-session";
import {
  applyPendingMarkReadOverlay,
  postPresenceNotificationAction,
} from "@/lib/presence/unified-notification-feed/pending-mark-overlay";

const FEED_LIMIT = 40;
const PULSE_DURATION_MS = 2600;
const FEED_FETCH_TIMEOUT_MS = 20_000;

type UnifiedNotificationFeedContextValue = {
  labels: UnifiedNotificationCenterLabels;
  notifications: PresenceNotification[];
  unreadCount: number;
  loading: boolean;
  centerOpen: boolean;
  pulseActive: boolean;
  toastNotification: PresenceNotification | null;
  preferences: PresenceNotificationPreferences | null;
  preferencesStatus: NotificationPreferencesStatus;
  /** @deprecated use preferencesStatus */
  preferencesLoading: boolean;
  /** @deprecated use preferencesStatus */
  preferencesLoadFailed: boolean;
  stableRequestKey: string | null;
  openCenter: () => void;
  closeCenter: () => void;
  refresh: () => Promise<boolean>;
  refreshPreferences: () => Promise<void>;
  applyPreferences: (preferences: PresenceNotificationPreferences) => void;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markConversationNotificationsRead: (conversationId: string) => Promise<void>;
  dismissNotification: (notificationId: string) => Promise<void>;
  openNotification: (notification: PresenceNotification) => Promise<void>;
  suppressToast: (notificationId: string) => void;
};

const UnifiedNotificationFeedContext = createContext<UnifiedNotificationFeedContextValue | null>(
  null,
);

type UnifiedNotificationFeedProviderProps = {
  children: ReactNode;
  labels: UnifiedNotificationCenterLabels;
};

export function UnifiedNotificationFeedProvider({
  children,
  labels,
}: UnifiedNotificationFeedProviderProps) {
  const pathname = usePathname();
  const [notifications, setNotifications] = useState<PresenceNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [centerOpen, setCenterOpen] = useState(false);
  const [pulseActive, setPulseActive] = useState(false);
  const [toastNotification, setToastNotification] = useState<PresenceNotification | null>(null);
  const [preferences, setPreferences] = useState<PresenceNotificationPreferences | null>(null);
  const [preferencesStatus, setPreferencesStatus] = useState<NotificationPreferencesStatus>("idle");
  const [stableRequestKey, setStableRequestKey] = useState<string | null>(null);

  const orgContextRef = useRef<{ key: string | null; ready: boolean }>({
    key: null,
    ready: false,
  });
  const authUserIdRef = useRef<string | null>(null);
  const preferencesRequestIdRef = useRef(0);
  const knownIdsRef = useRef<Set<string>>(new Set());
  const previousUnreadRef = useRef(0);
  const pulseTimerRef = useRef<number | null>(null);
  const suppressedToastIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const playedSoundIdsRef = useRef<Set<string>>(new Set());
  const audioPrimedRef = useRef(false);
  const preferencesRef = useRef<PresenceNotificationPreferences | null>(null);
  const pendingMarkReadRef = useRef<Set<string>>(new Set());
  const notificationsRef = useRef<PresenceNotification[]>([]);

  useEffect(() => {
    preferencesRef.current = preferences;
  }, [preferences]);

  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  const resetNotificationsForOrganizationChange = useCallback(() => {
    knownIdsRef.current.clear();
    initializedRef.current = false;
    playedSoundIdsRef.current.clear();
    suppressedToastIdsRef.current.clear();
    setNotifications([]);
    setUnreadCount(0);
    setToastNotification(null);
  }, []);

  const resetPreferencesForOrganizationChange = useCallback(() => {
    preferencesRequestIdRef.current += 1;
    setPreferences(null);
    preferencesRef.current = null;
    setPreferencesStatus("idle");
  }, []);

  const fetchOrganizationContext = useCallback(async () => {
    try {
      const res = await fetch("/api/app/organization-context", { cache: "no-store" });
      if (!res.ok) return null;
      return parseAppOrganizationContext(await res.json());
    } catch {
      return null;
    }
  }, []);

  const resolveStableKey = useCallback(async () => {
    try {
      if (!authUserIdRef.current) {
        authUserIdRef.current = await resolveNotificationAuthUserId();
      }
      const context = await fetchOrganizationContext();
      const stableKey = buildStableNotificationRequestKey(context, authUserIdRef.current);
      return { context, stableKey };
    } catch {
      return { context: null, stableKey: null };
    }
  }, [fetchOrganizationContext]);

  const ensureOrgReady = useCallback(async (): Promise<boolean> => {
    try {
      const { context, stableKey } = await resolveStableKey();
      const ready = isNotificationInboxReady({
        context,
        sellerApplicationExists: await fetchSellerApplicationNotificationAccess(),
        userId: authUserIdRef.current,
      });
      if (!ready) {
        orgContextRef.current = { key: stableKey, ready: false };
        return false;
      }
      const tenantScope = organizationTenantScopeKey(stableKey);
      const previousScope = organizationTenantScopeKey(orgContextRef.current.key);

      if (tenantScope && previousScope !== null && tenantScope !== previousScope) {
        resetNotificationsForOrganizationChange();
        resetPreferencesForOrganizationChange();
      }

      if (stableKey) {
        setStableRequestKey(stableKey);
      }

      orgContextRef.current = { key: stableKey, ready };
      return ready;
    } catch {
      orgContextRef.current = { key: null, ready: false };
      return false;
    }
  }, [resetNotificationsForOrganizationChange, resetPreferencesForOrganizationChange, resolveStableKey]);

  const preferencesStatusRef = useRef<NotificationPreferencesStatus>("idle");

  useEffect(() => {
    preferencesStatusRef.current = preferencesStatus;
  }, [preferencesStatus]);

  const runPreferencesLoad = useCallback(
    async (manualRetry: boolean, source: string) => {
      if (!canStartPreferencesLoad(preferencesStatusRef.current, manualRetry)) {
        return;
      }

      const requestId = ++preferencesRequestIdRef.current;
      setPreferencesStatus(manualRetry ? nextPreferencesStatusOnManualRetry() : "loading");

      const { context, stableKey } = await resolveStableKey();
      if (requestId !== preferencesRequestIdRef.current) {
        setPreferencesStatus((current) => (current === "loading" ? "idle" : current));
        return;
      }

      if (
        !isNotificationInboxReady({
          context,
          sellerApplicationExists: await fetchSellerApplicationNotificationAccess(),
          userId: authUserIdRef.current,
        })
      ) {
        if (process.env.NODE_ENV !== "production") {
          console.warn(
            "[UnifiedNotificationFeedProvider] preferences skipped",
            `source=${source}`,
            "reason=organization_not_ready",
            `stableKey=${stableKey ?? "null"}`,
            `hasCustomer=${context?.has_customer ?? false}`,
            `state=${context?.state ?? "null"}`,
          );
        }
        setPreferencesStatus(preferencesRef.current ? "ready" : "idle");
        return;
      }

      if (stableKey) {
        setStableRequestKey(stableKey);
        orgContextRef.current = { ...orgContextRef.current, key: stableKey, ready: true };
      }

      const result = await fetchNotificationPreferences(source, stableKey);
      if (requestId !== preferencesRequestIdRef.current) {
        setPreferencesStatus((current) => (current === "loading" ? "idle" : current));
        return;
      }

      if (result.preferences) {
        setPreferences(result.preferences);
        preferencesRef.current = result.preferences;
        setPreferencesStatus("ready");
        return;
      }

      if (process.env.NODE_ENV !== "production") {
        console.error(
          "[UnifiedNotificationFeedProvider] preferences load failed",
          `source=${source}`,
          `reason=${result.error ?? "unknown"}`,
          `httpStatus=${String(result.httpStatus ?? "null")}`,
          `stableKey=${stableKey ?? "null"}`,
          `parserAccepted=false`,
          `hasExistingPreferences=${preferencesRef.current != null}`,
        );
      }
      if (preferencesRef.current) {
        setPreferencesStatus("ready");
        return;
      }
      setPreferencesStatus("error");
    },
    [resolveStableKey],
  );

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const { context, stableKey } = await resolveStableKey();
      if (cancelled || !stableKey) return;

      const tenantScope = organizationTenantScopeKey(stableKey);
      const previousScope = organizationTenantScopeKey(orgContextRef.current.key);

      if (tenantScope && previousScope !== null && tenantScope !== previousScope) {
        resetNotificationsForOrganizationChange();
        resetPreferencesForOrganizationChange();
      }

      orgContextRef.current = {
        key: stableKey,
        ready: isNotificationInboxReady({
          context,
          sellerApplicationExists: await fetchSellerApplicationNotificationAccess(),
          userId: authUserIdRef.current,
        }),
      };
      setStableRequestKey(stableKey);
    })();

    return () => {
      cancelled = true;
    };
  }, [pathname, resetNotificationsForOrganizationChange, resetPreferencesForOrganizationChange, resolveStableKey]);

  useEffect(() => {
    if (!stableRequestKey) return;
    if (!orgContextRef.current.ready) return;
    if (preferencesStatus !== "idle") return;
    void runPreferencesLoad(false, "initial_load");
  }, [preferencesStatus, runPreferencesLoad, stableRequestKey]);

  const refreshPreferences = useCallback(async () => {
    await runPreferencesLoad(true, "manual_retry");
  }, [runPreferencesLoad]);

  const applyPreferences = useCallback((next: PresenceNotificationPreferences) => {
    setPreferences(next);
    preferencesRef.current = next;
    setPreferencesStatus("ready");
  }, []);

  const markReadOnServer = useCallback(async (notificationIds: string[]) => {
    const uniqueIds = notificationIds.filter((id) => {
      if (pendingMarkReadRef.current.has(id)) return false;
      pendingMarkReadRef.current.add(id);
      return true;
    });
    if (uniqueIds.length === 0) return;

    await Promise.all(
      uniqueIds.map(async (notificationId) => {
        try {
          await postPresenceNotificationAction(notificationId, "mark_as_reviewed");
        } finally {
          pendingMarkReadRef.current.delete(notificationId);
        }
      }),
    );
  }, []);

  const applyFeedEffects = useCallback(
    (
      feedNotifications: PresenceNotification[],
      prefs: PresenceNotificationPreferences | null,
      unreadCount: number,
    ) => {
      const session = getCompanionActiveSession();
      const seenSync = applyActiveCompanionSeenSync(
        { notifications: feedNotifications, unreadCount },
        session,
      );

      if (seenSync.idsToMarkRead.length > 0) {
        void markReadOnServer(seenSync.idsToMarkRead);
      }

      const syncedNotifications = seenSync.feed.notifications;
      const syncedUnreadCount = seenSync.feed.unreadCount;

      const newIds = detectNewNotificationIds(knownIdsRef.current, syncedNotifications);
      if (initializedRef.current && newIds.length > 0) {
        const newItems = syncedNotifications.filter((item) => newIds.includes(item.id));
        const playfulBell = newItems.find((item) => item.event_type === "playful_bell_moment");
        if (playfulBell) {
          setPulseActive(true);
          if (pulseTimerRef.current) {
            window.clearTimeout(pulseTimerRef.current);
          }
          pulseTimerRef.current = window.setTimeout(() => {
            setPulseActive(false);
            pulseTimerRef.current = null;
          }, PULSE_DURATION_MS);
        }

        void (async () => {
          for (const item of newItems) {
            if (!shouldPlayInAppNotificationSound(item, prefs)) continue;
            if (playedSoundIdsRef.current.has(item.id)) continue;
            playedSoundIdsRef.current.add(item.id);
            primeSoftBellAudio();
            await playSoftBellChimeAsync();
            break;
          }
        })();
      }

      for (const item of syncedNotifications) {
        knownIdsRef.current.add(item.id);
      }
      initializedRef.current = true;

      const replyToast = findUnreadCompanionReplyReady(
        syncedNotifications,
        suppressedToastIdsRef.current,
      );
      setToastNotification(replyToast);

      return { notifications: syncedNotifications, unreadCount: syncedUnreadCount };
    },
    [markReadOnServer],
  );

  const refresh = useCallback(async (): Promise<boolean> => {
    // Always clear the loading latch on early exits — otherwise the bell/inbox
    // hang forever on settings/audit routes or when org context is not ready.
    if (!shouldPollNotifications(pathname)) {
      setLoading(false);
      return true;
    }
    if (!(await ensureOrgReady())) {
      setLoading(false);
      return false;
    }

    try {
      const ok = await dedupeFetch("unified-presence-notifications", async () => {
        const res = await fetch(
          `/api/presence/notifications?limit=${FEED_LIMIT}&unread_only=false`,
          {
            cache: "no-store",
            signal: AbortSignal.timeout(FEED_FETCH_TIMEOUT_MS),
          },
        );
        if (!res.ok) return false;

        const data = (await res.json()) as unknown;
        const feed = parsePresenceNotificationFeed(data);
        const overlaid = applyPendingMarkReadOverlay(
          feed.notifications,
          feed.unreadCount,
          pendingMarkReadRef.current,
        );
        const prefs = preferencesRef.current;
        const synced = applyFeedEffects(overlaid.notifications, prefs, overlaid.unreadCount);
        setNotifications(synced.notifications);
        setUnreadCount(synced.unreadCount);
        return true;
      });
      return ok;
    } catch {
      return false;
    } finally {
      setLoading(false);
    }
  }, [applyFeedEffects, ensureOrgReady, pathname]);

  useEffect(() => {
    if (audioPrimedRef.current || typeof window === "undefined") return;

    const primeOnce = () => {
      if (audioPrimedRef.current) return;
      audioPrimedRef.current = true;
      primeSoftBellAudio();
      window.removeEventListener("pointerdown", primeOnce);
      window.removeEventListener("keydown", primeOnce);
    };

    window.addEventListener("pointerdown", primeOnce, { passive: true });
    window.addEventListener("keydown", primeOnce, { passive: true });

    return () => {
      window.removeEventListener("pointerdown", primeOnce);
      window.removeEventListener("keydown", primeOnce);
    };
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!isCommandCenterRoute(pathname)) {
      previousUnreadRef.current = unreadCount;
      return;
    }
    if (unreadCount > previousUnreadRef.current) {
      dispatchOperationalDataRefresh("notifications");
    }
    previousUnreadRef.current = unreadCount;
  }, [pathname, unreadCount]);

  const pollingEnabled = shouldPollNotifications(pathname);

  usePollingTask({
    taskKey: "unified-presence-notifications",
    intervalMs: pollingEnabled ? POLL_INTERVAL_NOTIFICATIONS_MS : 0,
    hiddenIntervalMs: pollingEnabled ? POLL_INTERVAL_HIDDEN_BADGE_MS : undefined,
    enabled: pollingEnabled,
    runImmediately: false,
    refreshOnVisible: true,
    execute: refresh,
  });

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      const target = notificationsRef.current.find((item) => item.id === notificationId);
      const wasUnread = Boolean(target && isNotificationUnread(target));
      if (wasUnread) {
        pendingMarkReadRef.current.add(notificationId);
        setNotifications((current) => patchNotificationReadLocally(current, notificationId));
        setUnreadCount((current) => Math.max(0, current - 1));
      }

      const ok = await postPresenceNotificationAction(notificationId, "mark_as_reviewed");
      pendingMarkReadRef.current.delete(notificationId);
      if (!ok && wasUnread) {
        await refresh();
        return;
      }
      // Authoritative Core unread_count after persist — keeps bell + inbox in sync.
      await refresh();
    },
    [refresh],
  );

  const markConversationNotificationsRead = useCallback(
    async (conversationId: string) => {
      const session = getCompanionActiveSession();
      const synced = applyActiveCompanionSeenSync(
        { notifications: notificationsRef.current, unreadCount: 0 },
        {
          panelVisible: true,
          conversationId,
          hasVisibleAssistantReply: session.hasVisibleAssistantReply || true,
        },
      );
      const idsToMark = synced.idsToMarkRead;
      if (idsToMark.length === 0) return;
      for (const id of idsToMark) pendingMarkReadRef.current.add(id);
      setNotifications(synced.feed.notifications);
      setUnreadCount((current) => Math.max(0, current - idsToMark.length));
      await markReadOnServer(idsToMark);
      await refresh();
    },
    [markReadOnServer, refresh],
  );

  const dismissNotification = useCallback(
    async (notificationId: string) => {
      const target = notificationsRef.current.find((item) => item.id === notificationId);
      const wasUnread = Boolean(target && isNotificationUnread(target));
      if (wasUnread) {
        pendingMarkReadRef.current.add(notificationId);
      }
      setNotifications((current) => patchNotificationArchivedLocally(current, notificationId));
      if (wasUnread) {
        setUnreadCount((current) => Math.max(0, current - 1));
      }
      suppressedToastIdsRef.current.add(notificationId);
      if (toastNotification?.id === notificationId) {
        setToastNotification(null);
      }
      const ok = await postPresenceNotificationAction(notificationId, "archive");
      pendingMarkReadRef.current.delete(notificationId);
      if (!ok) {
        await refresh();
        return;
      }
      await refresh();
    },
    [refresh, toastNotification?.id],
  );

  const openNotification = useCallback(
    async (notification: PresenceNotification) => {
      await markNotificationRead(notification.id);
      const href = notification.action_href?.trim();
      if (href) {
        window.location.assign(href);
      }
    },
    [markNotificationRead],
  );

  const suppressToast = useCallback((notificationId: string) => {
    suppressedToastIdsRef.current.add(notificationId);
    setToastNotification(null);
  }, []);

  const value = useMemo<UnifiedNotificationFeedContextValue>(
    () => ({
      labels,
      notifications,
      unreadCount,
      loading,
      centerOpen,
      pulseActive,
      toastNotification,
      preferences,
      preferencesStatus,
      preferencesLoading: preferencesStatus === "loading",
      preferencesLoadFailed: preferencesStatus === "error",
      stableRequestKey,
      openCenter: () => setCenterOpen(true),
      closeCenter: () => setCenterOpen(false),
      refresh,
      refreshPreferences,
      applyPreferences,
      markNotificationRead,
      markConversationNotificationsRead,
      dismissNotification,
      openNotification,
      suppressToast,
    }),
    [
      labels,
      notifications,
      unreadCount,
      loading,
      centerOpen,
      pulseActive,
      toastNotification,
      preferences,
      preferencesStatus,
      stableRequestKey,
      refresh,
      refreshPreferences,
      applyPreferences,
      markNotificationRead,
      markConversationNotificationsRead,
      dismissNotification,
      openNotification,
      suppressToast,
    ],
  );

  return (
    <UnifiedNotificationFeedContext.Provider value={value}>
      {children}
    </UnifiedNotificationFeedContext.Provider>
  );
}

export function useUnifiedNotificationFeed(): UnifiedNotificationFeedContextValue {
  const context = useContext(UnifiedNotificationFeedContext);
  if (!context) {
    throw new Error("useUnifiedNotificationFeed must be used within UnifiedNotificationFeedProvider");
  }
  return context;
}

export function useOptionalUnifiedNotificationFeed(): UnifiedNotificationFeedContextValue | null {
  return useContext(UnifiedNotificationFeedContext);
}

export function getLatestPlayfulBellMoment(
  notifications: PresenceNotification[],
): PresenceNotification | null {
  return findLatestByEventType(notifications, "playful_bell_moment");
}
