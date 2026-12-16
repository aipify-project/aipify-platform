/**
 * Server-side Control Center bundle (Agent 3).
 * Reuses #974 inventory projection + sealed orchestration/design contracts.
 * Never invents job counts or healthy status without evidence.
 */

import {
  DURABLE_ORCHESTRATION_BOUNDS,
  getDurableOrchestrationRouting,
  MASTER_ORCHESTRATION_DESIGN,
  MASTER_REGISTRY_CONTRACT_VERSION,
} from "@/lib/core/master-registry";
import { buildMasterEngineInventoryViewModel } from "@/lib/platform/master-engine-inventory";
import { OPERATIONAL_EVENT_CATALOG } from "@/lib/communication/operational-monitoring/events";
import {
  DOMAIN_AUTOMATION_HANDLERS,
  DOMAIN_AUTOMATION_REGISTRY_VERSION,
  assertAllAutomationHandlersDisarmed,
  listDomainAutomationHandlers,
} from "@/lib/communication/domain-automation-registry";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "@/lib/communication/shared-system-email-events";
import {
  assertOperationalOutboundDisarmed,
  buildOperationalEventWiring,
} from "@/lib/communication/operational-event-wiring";
import {
  assertEventDeliveryOutboundDisarmed,
  buildEventDeliveryMatrix,
} from "@/lib/communication/event-delivery-matrix";
import {
  DOMAIN_EVENT_INTENT_BRIDGE_VERSION,
  prepareDomainEventIntent,
} from "@/lib/communication/domain-event-intent-bridge";
import { SUPPORT_GUEST_REPLY_CORE_APPLIED } from "@/lib/platform-portal/support-center/guest-reply-portal";
import { SUPPORT_EMAIL_DELIVERY_LIVE } from "@/lib/platform-portal/support-center/email-notify-contract";
import { SUPPORT_EMAIL_TRANSPORT_ENABLED } from "@/lib/support-intake/types";
import {
  FOUNDATION_LIFECYCLE_INTENTS,
  assertLifecycleOutboundDisarmed,
  listCommercialJourneyKindsForControlCenter,
} from "./lifecycle-intents";
import { PRIVILEGED_CONTROL_DESIGNS } from "./privileged-controls";
import { CONTROL_CENTER_CONSOLIDATION } from "./routes";
import { CONTROL_CENTER_TABS, type ControlCenterTab } from "./tabs";
import { buildPlatformControlCenterViewModel } from "./view-model";
import {
  buildOperationalTelemetryBundle,
  type OperationalTelemetryBundle,
} from "./operational-telemetry";
import { buildExternalAssistantOpsBundle } from "./external-assistant-ops";
import { buildKompisFeedbackOpsBundle } from "./kompis-feedback-ops";
import { buildRemediationActions } from "./remediation";

export type EnterpriseControlCenterBundle = {
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
  generatedAtIso: string;
  consolidation: typeof CONTROL_CENTER_CONSOLIDATION;
  tabs: readonly ControlCenterTab[];
  inventory: ReturnType<typeof buildMasterEngineInventoryViewModel>;
  communicationGates: ReturnType<typeof buildPlatformControlCenterViewModel>["communicationGates"];
  robotHealth: ReturnType<typeof buildPlatformControlCenterViewModel>["robotHealth"];
  orchestration: {
    design: typeof MASTER_ORCHESTRATION_DESIGN;
    bounds: typeof DURABLE_ORCHESTRATION_BOUNDS;
    routing: ReturnType<typeof getDurableOrchestrationRouting>;
    /** Measured spend unknown until metering LIVE — never invent. */
    budgetActualVerified: false;
    budgetUnits: null;
    actualSpendUnits: null;
  };
  workflows: {
    lifecycleIntents: typeof FOUNDATION_LIFECYCLE_INTENTS;
    outboundDisarmed: ReturnType<typeof assertLifecycleOutboundDisarmed>;
    commercialJourneyKinds: ReturnType<typeof listCommercialJourneyKindsForControlCenter>;
  };
  automation: {
    registryVersion: typeof DOMAIN_AUTOMATION_REGISTRY_VERSION;
    handlerCount: number;
    outboundDisarmed: boolean;
    handlers: ReturnType<typeof listDomainAutomationHandlers>;
  };
  activity: {
    /** Catalog of known event types — not live counts. */
    operationalEventCatalogSize: number;
    operationalEventKeys: readonly string[];
    liveEventCountsVerified: false;
  };
  privilegedControls: typeof PRIVILEGED_CONTROL_DESIGNS;
  quickLinks: ReturnType<typeof buildPlatformControlCenterViewModel>["quickLinks"];
  opsHubLinks: ReturnType<typeof buildPlatformControlCenterViewModel>["opsHubLinks"];
  telemetry: OperationalTelemetryBundle;
  externalAssistants: ReturnType<typeof buildExternalAssistantOpsBundle>;
  kompisFeedback: ReturnType<typeof buildKompisFeedbackOpsBundle>;
  remediation: ReturnType<typeof buildRemediationActions>;
  eventWiring: ReturnType<typeof buildOperationalEventWiring>;
  eventDeliveryMatrix: ReturnType<typeof buildEventDeliveryMatrix>;
  domainEventBridge: {
    version: typeof DOMAIN_EVENT_INTENT_BRIDGE_VERSION;
    outboundArmed: false;
    /** Prepare-only sample — not live provider evidence. */
    samplePrepareOk: boolean;
  };
  secretsExposed: false;
  crossTenantDataExposed: false;
};

export function buildEnterpriseControlCenterBundle(): EnterpriseControlCenterBundle {
  if (!assertOperationalOutboundDisarmed()) {
    throw new Error("operational_outbound_unexpectedly_armed");
  }
  if (!assertEventDeliveryOutboundDisarmed()) {
    throw new Error("event_delivery_outbound_unexpectedly_armed");
  }
  const base = buildPlatformControlCenterViewModel();
  const inventory = buildMasterEngineInventoryViewModel();
  const telemetry = buildOperationalTelemetryBundle();
  const eventDeliveryMatrix = buildEventDeliveryMatrix();
  const sampleBridge = prepareDomainEventIntent({
    eventKind: DOMAIN_AUTOMATION_HANDLERS[0]?.eventKind ?? "unknown",
    eventId: "bundle-sample-not-live",
    recipientRef: "platform-operator",
    channel: "platform",
    templateVersion: "bundle-sample",
  });
  return {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    generatedAtIso: new Date().toISOString(),
    consolidation: CONTROL_CENTER_CONSOLIDATION,
    tabs: CONTROL_CENTER_TABS,
    inventory,
    communicationGates: base.communicationGates,
    robotHealth: base.robotHealth,
    orchestration: {
      design: MASTER_ORCHESTRATION_DESIGN,
      bounds: DURABLE_ORCHESTRATION_BOUNDS,
      routing: getDurableOrchestrationRouting(),
      budgetActualVerified: false,
      budgetUnits: null,
      actualSpendUnits: null,
    },
    workflows: {
      lifecycleIntents: FOUNDATION_LIFECYCLE_INTENTS,
      outboundDisarmed: assertLifecycleOutboundDisarmed(),
      commercialJourneyKinds: listCommercialJourneyKindsForControlCenter(),
    },
    automation: {
      registryVersion: DOMAIN_AUTOMATION_REGISTRY_VERSION,
      handlerCount: DOMAIN_AUTOMATION_HANDLERS.length,
      outboundDisarmed: assertAllAutomationHandlersDisarmed(),
      handlers: listDomainAutomationHandlers(),
    },
    activity: {
      operationalEventCatalogSize: OPERATIONAL_EVENT_CATALOG.length,
      operationalEventKeys: OPERATIONAL_EVENT_CATALOG.map((e) => e.key),
      liveEventCountsVerified: false,
    },
    privilegedControls: PRIVILEGED_CONTROL_DESIGNS,
    quickLinks: base.quickLinks,
    opsHubLinks: base.opsHubLinks,
    telemetry,
    externalAssistants: buildExternalAssistantOpsBundle(),
    kompisFeedback: buildKompisFeedbackOpsBundle(),
    remediation: buildRemediationActions(telemetry.services),
    eventWiring: buildOperationalEventWiring(),
    eventDeliveryMatrix,
    domainEventBridge: {
      version: DOMAIN_EVENT_INTENT_BRIDGE_VERSION,
      outboundArmed: false,
      samplePrepareOk: sampleBridge.ok === true && sampleBridge.outboundArmed === false,
    },
    secretsExposed: false,
    crossTenantDataExposed: false,
  };
}

/** Honest gate snapshot for telemetry gap reporting. */
export function listControlCenterTelemetryGaps(): readonly string[] {
  const gaps: string[] = [];
  if (!SUPPORT_EMAIL_TRANSPORT_ENABLED) gaps.push("support_email_transport_off");
  if (!SUPPORT_EMAIL_DELIVERY_LIVE) gaps.push("support_email_delivery_not_live");
  if (!SUPPORT_GUEST_REPLY_CORE_APPLIED) gaps.push("guest_reply_core_flag_off");
  if (SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED === false) {
    gaps.push("shared_provider_send_disarmed");
  }
  gaps.push("live_job_history_unverified");
  gaps.push("budget_actual_spend_unverified");
  gaps.push("presence_ops_feed_aggregate_unverified");
  return gaps;
}
