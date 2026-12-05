/**
 * Read-only Operations Health telemetry adapters (passive evidence only).
 *
 * Does not call paid APIs, create incidents, or write Core.
 * External webhook registration, scheduled writes, and SQL ensure require a
 * separate exact owner YES pack before activation.
 */

export type HealthTelemetrySourceKind =
  | "core_incident_table"
  | "core_alert_table"
  | "core_deployment_table"
  | "platform_updates"
  | "platform_playbook_executions"
  | "vercel_deployment_events"
  | "integration_provider_status"
  | "authenticated_health_check";

export type HealthTelemetryLaneStatus =
  | "wired_read_only"
  | "available_when_rows_exist"
  | "adapter_ready_gated"
  | "requires_owner_yes";

export type HealthTelemetryLane = {
  id: string;
  source: HealthTelemetrySourceKind;
  serviceKeys: string[];
  status: HealthTelemetryLaneStatus;
  freshnessMs: number;
  notes: string;
};

/** Canonical service evidence contract for Platform Health (read model). */
export const OPERATIONS_HEALTH_TELEMETRY_LANES: HealthTelemetryLane[] = [
  {
    id: "incidents",
    source: "core_incident_table",
    serviceKeys: ["*"],
    status: "available_when_rows_exist",
    freshnessMs: 60 * 60 * 1000,
    notes: "Open incidents in platform_health_incidents drive incident/degraded status.",
  },
  {
    id: "alerts",
    source: "core_alert_table",
    serviceKeys: [
      "email_delivery",
      "payment_infrastructure",
      "marketplace_services",
      "notification_services",
      "authentication",
    ],
    status: "available_when_rows_exist",
    freshnessMs: 60 * 60 * 1000,
    notes: "Category-scoped alerts degrade matching services when unresolved.",
  },
  {
    id: "deployments",
    source: "core_deployment_table",
    serviceKeys: [],
    status: "available_when_rows_exist",
    freshnessMs: 24 * 60 * 60 * 1000,
    notes: "Current deployment requires version + deployed_at evidence; otherwise unknown.",
  },
  {
    id: "platform_updates",
    source: "platform_updates",
    serviceKeys: ["database", "background_jobs", "notification_services"],
    status: "wired_read_only",
    freshnessMs: 60 * 60 * 1000,
    notes: "Existing Core table consulted when present for maintenance windows.",
  },
  {
    id: "playbook_failures",
    source: "platform_playbook_executions",
    serviceKeys: ["background_jobs", "notification_services"],
    status: "wired_read_only",
    freshnessMs: 24 * 60 * 60 * 1000,
    notes: "Failed executions in last 24h degrade job/notification services when table exists.",
  },
  {
    id: "vercel_deployments",
    source: "vercel_deployment_events",
    serviceKeys: [],
    status: "requires_owner_yes",
    freshnessMs: 60 * 60 * 1000,
    notes: "Authorized Vercel Production event intake for deployment history — gated YES.",
  },
  {
    id: "integration_providers",
    source: "integration_provider_status",
    serviceKeys: ["payment_infrastructure", "email_delivery", "authentication"],
    status: "adapter_ready_gated",
    freshnessMs: 15 * 60 * 1000,
    notes: "Reuse sanctioned integration status reads only — no secret disclosure.",
  },
  {
    id: "authenticated_checks",
    source: "authenticated_health_check",
    serviceKeys: ["database", "authentication"],
    status: "adapter_ready_gated",
    freshnessMs: 5 * 60 * 1000,
    notes: "Existing authenticated health checks when already authorized — passive.",
  },
];

export function listGatedHealthTelemetryLanes(): HealthTelemetryLane[] {
  return OPERATIONS_HEALTH_TELEMETRY_LANES.filter(
    (lane) =>
      lane.status === "requires_owner_yes" || lane.status === "adapter_ready_gated",
  );
}
