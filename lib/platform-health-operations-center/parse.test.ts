import assert from "node:assert/strict";
import { parsePlatformHealthOperationsCenter } from "./parse";

const parsed = parsePlatformHealthOperationsCenter({
  principle: "test",
  services: [
    { key: "database", label: "Database connectivity", status: "unknown", checked_at: null },
  ],
  executive_summary: {
    active_organizations: 7,
    active_subscriptions: 2,
    platform_uptime_pct: null,
    open_incidents: 0,
    resolved_incidents_this_month: 0,
    critical_alerts: 0,
  },
  incidents: [],
  resolved_incidents: [],
  alerts: [],
  deployment: { version: "—", previous_version: null, deployed_at: "", initiator: "", status: "successful" },
  deployment_history: [],
  audit_logs: [],
  can_manage: true,
});

assert.ok(parsed);
assert.equal(parsed!.executive_summary.platform_uptime_pct, null);
assert.equal(parsed!.deployment, null);
assert.equal(parsed!.monitoring_tables_empty, true);

const withDeploy = parsePlatformHealthOperationsCenter({
  ...parsed,
  deployment: {
    version: "abc123",
    previous_version: null,
    deployed_at: "2026-12-05T18:00:00.000Z",
    initiator: "platform",
    status: "successful",
  },
});
assert.ok(withDeploy?.deployment);
assert.equal(withDeploy!.deployment!.version, "abc123");

console.log("platform-health-operations-center/parse.test.ts: ok");
