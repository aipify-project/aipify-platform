import assert from "node:assert/strict";
import test from "node:test";
import { TEAM_INVITE_DELIVERY_CONNECTED } from "@/lib/app-portal/team/invite-transport";
import { COMMERCIAL_RUNTIME_MASTER } from "@/lib/commercial-billing-sales/runtime";
import {
  formatBedriftCapacityNote,
  resolveBedriftCommercialBlockers,
} from "./bedrift-commercial-blockers";

test("commercial gates remain fail-closed (Agent 1 / Agent 3)", () => {
  assert.equal(COMMERCIAL_RUNTIME_MASTER.purchaseCtaAllowed, false);
  assert.equal(TEAM_INVITE_DELIVERY_CONNECTED, false);
});

test("blockers surface checkout + invite when license missing", () => {
  const blockers = resolveBedriftCommercialBlockers({ bedriftAccess: "not_licensed" });
  assert.deepEqual(
    blockers.map((b) => b.id).sort(),
    ["checkout_closed", "invite_email_off", "license_not_active"].sort(),
  );
});

test("licensed workspace still reports closed checkout and invite email", () => {
  const blockers = resolveBedriftCommercialBlockers({ bedriftAccess: "licensed" });
  assert.ok(blockers.some((b) => b.id === "checkout_closed"));
  assert.ok(blockers.some((b) => b.id === "invite_email_off"));
  assert.ok(!blockers.some((b) => b.id === "license_not_active"));
});

test("capacity note never uses numeric dash placeholders", () => {
  const labels = {
    unavailable: "UNAVAIL",
    unknown: "UNKNOWN",
    line: "{active} of {capacity}",
    activeOnly: "{active} active",
  };
  assert.equal(
    formatBedriftCapacityNote({ capacity: { kind: "unavailable" }, labels }),
    "UNAVAIL",
  );
  assert.equal(
    formatBedriftCapacityNote({
      capacity: { kind: "available", employeesActive: null, employeesCapacity: null },
      labels,
    }),
    "UNKNOWN",
  );
  assert.equal(
    formatBedriftCapacityNote({
      capacity: { kind: "available", employeesActive: null, employeesCapacity: 10 },
      labels,
    }),
    "UNKNOWN",
  );
  assert.equal(
    formatBedriftCapacityNote({
      capacity: { kind: "available", employeesActive: 3, employeesCapacity: null },
      labels,
    }),
    "3 active",
  );
  assert.equal(
    formatBedriftCapacityNote({
      capacity: { kind: "available", employeesActive: 2, employeesCapacity: 5 },
      labels,
    }),
    "2 of 5",
  );
  assert.ok(!formatBedriftCapacityNote({
    capacity: { kind: "available", employeesActive: null, employeesCapacity: 5 },
    labels,
  }).includes("—"));
});
