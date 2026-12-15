/**
 * Authoritative event → Platform Presence operational alert.
 * Push/email remain disarmed until YES_ACTIVATE_OPERATIONAL_MONITORING_OWNER_ALERTS_V1.
 * No parallel notification store — Presence only.
 */

import type { CicOperationalEvent } from "@/lib/commerce-integration-center/operational-events";
import {
  bridgeCoreEventToOperational,
  CORE_TO_OPERATIONAL_EVENT,
} from "@/lib/communication/lifecycle-event-bridge";
import type { OperationalRecipientPreference } from "./recipients";
import {
  writeOperationalPresenceNotification,
  type PresenceRpcClient,
} from "./presence-writer";
import type { OperationalEventKey } from "./events";

const CIC_KIND_TO_CORE: Record<CicOperationalEvent["kind"], string | null> = {
  connector_failure: "integration_failed",
  stale_synchronization: "commerce_sync_failed",
  invalid_webhook: "integration_failed",
  paid_order_without_attribution: "seller_attribution_missing",
  commission_mismatch: "commission_failed",
  connection_verified: null,
  connection_disconnected: "integration_failed",
  import_completed: null,
};

export type OperationalIngestResult =
  | {
      ok: true;
      eventKey: OperationalEventKey;
      notificationId: string | null;
      presenceWritten: boolean;
      pushArmed: false;
      emailArmed: false;
    }
  | { ok: false; reason: string };

function defaultPlatformRecipients(): OperationalRecipientPreference[] {
  return [
    {
      userRef: "platform_ops",
      roles: ["platform_operations"],
      channels: { platform: true, push: false, email: false },
      locale: "en",
      minSeverity: "informational",
    },
  ];
}

/**
 * Ingest a Core/Finance/integration event name into operational monitoring.
 * Writes Platform Presence when rpc + tenantId provided; never arms push/email.
 */
export async function ingestOperationalCoreEvent(input: {
  coreEvent: string;
  recordRef: string;
  title: string;
  body: string;
  tenantId?: string;
  rpc?: PresenceRpcClient;
  configuredRecipients?: OperationalRecipientPreference[];
}): Promise<OperationalIngestResult> {
  if (!CORE_TO_OPERATIONAL_EVENT[input.coreEvent]) {
    return { ok: false, reason: "unmapped_core_event" };
  }

  const prepared = bridgeCoreEventToOperational({
    coreEvent: input.coreEvent,
    recordRef: input.recordRef,
    title: input.title,
    body: input.body,
    configuredRecipients: input.configuredRecipients ?? defaultPlatformRecipients(),
  });
  if (!prepared.ok) {
    return { ok: false, reason: prepared.reason };
  }

  let notificationId: string | null = null;
  let presenceWritten = false;
  if (input.tenantId && input.rpc) {
    const wrote = await writeOperationalPresenceNotification({
      tenantId: input.tenantId,
      envelope: prepared.envelope,
      title: input.title,
      body: input.body,
      rpc: input.rpc,
    });
    if (!wrote.ok) {
      return { ok: false, reason: wrote.reason };
    }
    notificationId = wrote.notificationId;
    presenceWritten = true;
  }

  return {
    ok: true,
    eventKey: prepared.envelope.eventKey,
    notificationId,
    presenceWritten,
    pushArmed: false,
    emailArmed: false,
  };
}

/** Accept CIC handoff envelopes from Commerce Integration Center (Agent 4). */
export async function ingestCicOperationalEvent(input: {
  event: CicOperationalEvent;
  tenantId?: string;
  rpc?: PresenceRpcClient;
  configuredRecipients?: OperationalRecipientPreference[];
}): Promise<OperationalIngestResult> {
  const coreEvent = CIC_KIND_TO_CORE[input.event.kind];
  if (!coreEvent) {
    return { ok: false, reason: "cic_kind_not_alertable" };
  }
  const recordRef =
    input.event.connectionId ||
    input.event.organizationId ||
    input.event.reasonCode.slice(0, 64);
  return ingestOperationalCoreEvent({
    coreEvent,
    recordRef,
    title: `Integration attention: ${input.event.kind}`,
    body: `${input.event.providerId} · ${input.event.reasonCode}`,
    tenantId: input.tenantId,
    rpc: input.rpc,
    configuredRecipients: input.configuredRecipients,
  });
}

/** Support / shared email delivery failure → ops alert (platform channel only). */
export async function ingestEmailDeliveryFailure(input: {
  recordRef: string;
  reasonCode: string;
  tenantId?: string;
  rpc?: PresenceRpcClient;
}): Promise<OperationalIngestResult> {
  return ingestOperationalCoreEvent({
    coreEvent: "email_delivery_failed",
    recordRef: input.recordRef,
    title: "Email delivery needs attention",
    body: input.reasonCode.slice(0, 500),
    tenantId: input.tenantId,
    rpc: input.rpc,
  });
}
