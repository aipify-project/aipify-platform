import assert from "node:assert/strict";
import {
  projectOperationsHealthFromCenter,
  projectOperationsHealthFromRaw,
  summarizeOperationsHealthStatus,
  unavailableOperationsHealthProjection,
} from "./operations-health-projection";
import type { PlatformHealthOperationsCenter } from "@/lib/platform-health-operations-center";

const baseCenter = (overrides: Partial<PlatformHealthOperationsCenter> = {}): PlatformHealthOperationsCenter => ({
  principle: "test",
  services: [
    {
      key: "database",
      label: "Database",
      status: "operational",
      checked_at: new Date().toISOString(),
    },
  ],
  executive_summary: {
    active_organizations: 3,
    active_subscriptions: 1,
    platform_uptime_pct: 99.9,
    open_incidents: 0,
    resolved_incidents_this_month: 0,
    critical_alerts: 0,
  },
  incidents: [],
  resolved_incidents: [],
  alerts: [],
  deployment: null,
  deployment_history: [],
  audit_logs: [],
  can_manage: true,
  monitoring_tables_empty: true,
  ...overrides,
});

assert.equal(
  unavailableOperationsHealthProjection("x").state,
  "unavailable",
);

const ready = projectOperationsHealthFromCenter(baseCenter());
assert.equal(ready.state, "ready");
assert.equal(ready.platformUptimePct, 99.9);
assert.equal(summarizeOperationsHealthStatus(ready), "operational");

const stale = projectOperationsHealthFromCenter(
  baseCenter({
    services: [
      {
        key: "database",
        label: "Database",
        status: "operational",
        checked_at: "2020-01-01T00:00:00.000Z",
      },
    ],
  }),
);
assert.equal(stale.state, "partial");
assert.equal(stale.platformUptimePct, null);
assert.equal(summarizeOperationsHealthStatus(stale), "degraded");

const emptyServices = projectOperationsHealthFromCenter(baseCenter({ services: [] }));
assert.equal(emptyServices.state, "partial");
assert.equal(summarizeOperationsHealthStatus(emptyServices), "unknown");

const unobserved = projectOperationsHealthFromCenter(
  baseCenter({
    services: [
      { key: "database", label: "Database", status: "unknown", checked_at: "" },
      { key: "authentication", label: "Auth", status: "unknown", checked_at: "" },
    ],
    executive_summary: {
      active_organizations: 7,
      active_subscriptions: 2,
      platform_uptime_pct: null,
      open_incidents: 0,
      resolved_incidents_this_month: 0,
      critical_alerts: 0,
    },
  }),
);
assert.equal(unobserved.reason, "services_unobserved");
assert.equal(unobserved.platformUptimePct, null);
assert.equal(unobserved.services.every((s) => !s.stale), true);
assert.equal(summarizeOperationsHealthStatus(unobserved), "unknown");

assert.equal(projectOperationsHealthFromRaw(null).state, "error");

console.log("operations-health-projection.test.ts: ok");
