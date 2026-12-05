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
  deployment: {
    version: "1",
    previous_version: null,
    deployed_at: "",
    initiator: "",
    status: "successful",
  },
  deployment_history: [],
  audit_logs: [],
  can_manage: true,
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

assert.equal(projectOperationsHealthFromRaw(null).state, "error");

console.log("operations-health-projection.test.ts: ok");
