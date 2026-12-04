import type { PresenceNotification } from "@/lib/presence/notification-state";
import { isNotificationUnread } from "./parse-feed";

/**
 * Keep optimistic mark-as-read stable while the Core action / refresh race.
 * Without this overlay, a concurrent list refresh can restore unread badges
 * after the user already marked an item read.
 */
export function applyPendingMarkReadOverlay(
  notifications: PresenceNotification[],
  unreadCount: number,
  pendingIds: ReadonlySet<string>,
): { notifications: PresenceNotification[]; unreadCount: number } {
  if (pendingIds.size === 0) {
    return { notifications, unreadCount };
  }

  const readAt = new Date().toISOString();
  let suppressed = 0;
  const next = notifications.map((notification) => {
    if (!pendingIds.has(notification.id) || !isNotificationUnread(notification)) {
      return notification;
    }
    suppressed += 1;
    return {
      ...notification,
      status: "read",
      read_at: notification.read_at ?? readAt,
    };
  });

  return {
    notifications: next,
    unreadCount: Math.max(0, unreadCount - suppressed),
  };
}

export async function postPresenceNotificationAction(
  notificationId: string,
  actionType: "mark_as_reviewed" | "archive" | "dismiss",
): Promise<boolean> {
  try {
    const res = await fetch(`/api/presence/notifications/${notificationId}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action_type: actionType }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
