import type { NotificationActionType } from "@/lib/presence/notifications";

export const OPERATIONAL_NOTIFICATION_ACTIONS = [
  "acknowledge",
  "resolve",
  "view_record",
  "escalate",
] as const;

export type OperationalNotificationAction = (typeof OPERATIONAL_NOTIFICATION_ACTIONS)[number];

/** Map ops actions onto existing Presence action types where possible. */
export function mapOperationalActionToPresence(
  action: OperationalNotificationAction,
): NotificationActionType {
  switch (action) {
    case "acknowledge":
      return "mark_as_reviewed";
    case "resolve":
      return "dismiss";
    case "escalate":
      return "escalate";
    case "view_record":
    default:
      return "view_details";
  }
}

export type OperationalDeliveryAttempt = {
  channel: "platform" | "push" | "email";
  status: "queued" | "sent" | "delivered" | "failed" | "suppressed";
  attemptedAtIso: string;
  providerRef: string | null;
  failureReason: string | null;
};

export type OperationalAlertLifecycle = {
  idempotencyKey: string;
  status: "open" | "acknowledged" | "resolved";
  acknowledgedAtIso: string | null;
  resolvedAtIso: string | null;
  deliveryHistory: OperationalDeliveryAttempt[];
};

export function applyOperationalAcknowledge(
  row: OperationalAlertLifecycle,
  atIso: string,
): OperationalAlertLifecycle {
  if (row.status === "resolved") return row;
  return {
    ...row,
    status: "acknowledged",
    acknowledgedAtIso: row.acknowledgedAtIso ?? atIso,
  };
}

export function applyOperationalResolve(
  row: OperationalAlertLifecycle,
  atIso: string,
): OperationalAlertLifecycle {
  return {
    ...row,
    status: "resolved",
    acknowledgedAtIso: row.acknowledgedAtIso ?? atIso,
    resolvedAtIso: atIso,
  };
}

export function hasFailedOperationalDelivery(row: OperationalAlertLifecycle): boolean {
  return row.deliveryHistory.some((d) => d.status === "failed");
}
