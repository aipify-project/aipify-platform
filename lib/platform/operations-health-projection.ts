/**
 * Shared typed health observation / read projection for Platform Dashboard Drift,
 * Operations Overview, Platform status, and related indicators.
 *
 * One definition + timestamp — panels must not invent alternate health models.
 */

import {
  parsePlatformHealthOperationsCenter,
  type PlatformHealthOperationsCenter,
  type PlatformHealthService,
  type ServiceStatus,
} from "@/lib/platform-health-operations-center";

export type OperationsHealthObservationState =
  | "ready"
  | "partial"
  | "unavailable"
  | "unauthorized"
  | "error";

export type OperationsHealthServiceProjection = {
  key: string;
  label: string;
  status: ServiceStatus;
  /** ISO timestamp of last verification when known */
  checkedAt: string | null;
  /** True when checkedAt is missing or older than freshness window */
  stale: boolean;
};

export type OperationsHealthProjection = {
  state: OperationsHealthObservationState;
  reason: string | null;
  /** Shared clock for Dashboard Drift + Operations Overview + Platform status */
  observedAt: string;
  definitionVersion: "operations_health_projection_v1";
  openIncidents: number | null;
  criticalAlerts: number | null;
  activeOrganizations: number | null;
  activeSubscriptions: number | null;
  /** Only when Core provides a measured uptime — never invent 100% */
  platformUptimePct: number | null;
  services: OperationsHealthServiceProjection[];
  canManage: boolean;
  /** Deep link into Operations Platform status */
  detailHref: string;
};

export const OPERATIONS_HEALTH_PROJECTION_VERSION =
  "operations_health_projection_v1" as const;

/** Service observations older than this are marked stale (not inventing downtime). */
export const OPERATIONS_HEALTH_STALE_MS = 60 * 60 * 1000;

export function unavailableOperationsHealthProjection(
  reason: string,
  state: OperationsHealthObservationState = "unavailable",
): OperationsHealthProjection {
  return {
    state,
    reason,
    observedAt: new Date().toISOString(),
    definitionVersion: OPERATIONS_HEALTH_PROJECTION_VERSION,
    openIncidents: null,
    criticalAlerts: null,
    activeOrganizations: null,
    activeSubscriptions: null,
    platformUptimePct: null,
    services: [],
    canManage: false,
    detailHref: "/platform/operations/platform-health",
  };
}

function isStale(checkedAt: string | null, nowMs: number): boolean {
  if (!checkedAt) return true;
  const ts = Date.parse(checkedAt);
  if (!Number.isFinite(ts)) return true;
  return nowMs - ts > OPERATIONS_HEALTH_STALE_MS;
}

function projectService(
  service: PlatformHealthService,
  nowMs: number,
): OperationsHealthServiceProjection {
  const checkedAt = service.checked_at?.trim() ? service.checked_at : null;
  return {
    key: service.key,
    label: service.label || service.key,
    status: service.status,
    checkedAt,
    stale: isStale(checkedAt, nowMs),
  };
}

/**
 * Project Core health center payload into the shared read model.
 * Returns unavailable when parse fails — never fabricates operational green.
 */
export function projectOperationsHealthFromCenter(
  center: PlatformHealthOperationsCenter,
  nowMs: number = Date.now(),
): OperationsHealthProjection {
  const services = center.services.map((s) => projectService(s, nowMs));
  const summary = center.executive_summary;
  const anyStale = services.some((s) => s.stale);
  const state: OperationsHealthObservationState =
    services.length === 0 ? "partial" : anyStale ? "partial" : "ready";

  // Uptime: only surface when Core sent a finite number AND at least one fresh service
  // check exists — otherwise leave null (no invented 99.9%).
  const hasFreshService = services.some((s) => !s.stale);
  const uptimeRaw = summary.platform_uptime_pct;
  const platformUptimePct =
    hasFreshService && Number.isFinite(uptimeRaw) ? uptimeRaw : null;

  return {
    state,
    reason: services.length === 0 ? "no_service_observations" : anyStale ? "stale_service_observations" : null,
    observedAt: new Date(nowMs).toISOString(),
    definitionVersion: OPERATIONS_HEALTH_PROJECTION_VERSION,
    openIncidents: summary.open_incidents,
    criticalAlerts: summary.critical_alerts,
    activeOrganizations: summary.active_organizations,
    activeSubscriptions: summary.active_subscriptions,
    platformUptimePct,
    services,
    canManage: center.can_manage,
    detailHref: "/platform/operations/platform-health",
  };
}

export function projectOperationsHealthFromRaw(
  raw: unknown,
  nowMs: number = Date.now(),
): OperationsHealthProjection {
  const parsed = parsePlatformHealthOperationsCenter(raw);
  if (!parsed) {
    return unavailableOperationsHealthProjection("health_center_parse_failed", "error");
  }
  return projectOperationsHealthFromCenter(parsed, nowMs);
}

/** Aggregate status for compact Dashboard Drift KPI — never green when unknown/stale. */
export function summarizeOperationsHealthStatus(
  projection: OperationsHealthProjection,
): "operational" | "degraded" | "incident" | "unknown" {
  if (projection.state === "unavailable" || projection.state === "unauthorized" || projection.state === "error") {
    return "unknown";
  }
  if (projection.services.length === 0) return "unknown";
  if (projection.services.some((s) => s.status === "incident")) return "incident";
  if (
    projection.services.some(
      (s) =>
        s.status === "degraded" ||
        s.status === "maintenance" ||
        s.status === "unknown" ||
        s.stale,
    )
  ) {
    return "degraded";
  }
  if (projection.state === "partial") return "degraded";
  return "operational";
}
