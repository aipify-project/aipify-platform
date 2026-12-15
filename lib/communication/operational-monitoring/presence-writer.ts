/**
 * Core Presence writer for operational monitoring alerts.
 * Reuses record_presence_notification — no parallel notification store.
 * Email/push remain disarmed unless separate owner YES.
 */

import type { OperationalNotificationEnvelope } from "./dispatch";
import { mapOperationalActionToPresence } from "./actions";

export type PresenceRpcClient = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rpc: (fn: string, args?: Record<string, unknown>) => any;
};

export type OperationalPresenceWriteResult =
  | { ok: true; notificationId: string; deduped: boolean }
  | { ok: false; reason: string };

/**
 * Persist Platform in-app notification for an operational envelope.
 * Idempotent via metadata.dedupe_key when Core supports unique lookup;
 * otherwise caller should check before write.
 */
export async function writeOperationalPresenceNotification(input: {
  tenantId: string;
  envelope: OperationalNotificationEnvelope;
  title: string;
  body: string;
  rpc: PresenceRpcClient;
}): Promise<OperationalPresenceWriteResult> {
  if (!/^[0-9a-f-]{36}$/i.test(input.tenantId)) {
    return { ok: false, reason: "invalid_tenant" };
  }
  if (!input.envelope.deliveryArmed.platform) {
    return { ok: false, reason: "platform_channel_disarmed" };
  }

  const actions = input.envelope.actions.map((a) => ({
    id: a.operational,
    type: mapOperationalActionToPresence(a.operational),
    label: a.operational,
    href: a.operational === "view_record" ? input.envelope.recordHref : undefined,
  }));

  try {
    const { data, error } = await input.rpc.rpc("record_presence_notification", {
      p_tenant_id: input.tenantId,
      p_event_type: `ops_${input.envelope.eventKey}`,
      p_level: input.envelope.presenceLevel,
      p_title: input.title.slice(0, 200),
      p_body: input.body.slice(0, 2000),
      p_channels: ["in_app", "desktop"],
      p_actions: actions,
      p_action_href: input.envelope.recordHref,
      p_metadata: {
        dedupe_key: input.envelope.idempotencyKey,
        source: "operational_monitoring",
        severity: input.envelope.severity,
        event_key: input.envelope.eventKey,
        connect_monitor_tag: input.envelope.connectMonitorTag,
        email: false,
        push: false,
        sound: input.envelope.severity === "critical",
      },
    });
    if (error) {
      return { ok: false, reason: error.message ?? "rpc_failed" };
    }
    if (!data) {
      return { ok: false, reason: "empty_notification_id" };
    }
    return { ok: true, notificationId: String(data), deduped: false };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : "write_failed",
    };
  }
}
