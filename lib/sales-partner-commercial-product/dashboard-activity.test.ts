import assert from "node:assert/strict";
import {
  mapApplicationRowsToEvents,
  mapMaterialRowsToEvents,
  mergeDashboardActivityEvents,
} from "./dashboard-activity";

const apps = mapApplicationRowsToEvents([
  {
    id: "a1",
    status: "pending",
    created_at: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "a2",
    status: "approved",
    created_at: "2026-12-01T09:00:00.000Z",
    decided_at: "2026-12-01T11:00:00.000Z",
  },
]);
assert.equal(apps.length, 2);
assert.equal(apps[0]?.kind, "application_received");
assert.equal(apps[1]?.kind, "application_approved");

const materials = mapMaterialRowsToEvents([
  { id: "m1", status: "published", published_at: "2026-12-02T08:00:00.000Z" },
]);
assert.equal(materials[0]?.kind, "material_published");

const merged = mergeDashboardActivityEvents([apps, materials], 10);
assert.equal(merged[0]?.id, "material:m1");

console.log("dashboard-activity.test.ts: ok");
