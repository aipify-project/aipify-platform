import assert from "node:assert/strict";
import {
  commercialOwnershipNeverFromCsp,
  presentCommercialEntitlement,
} from "./commercial-entitlement-presentation";
import type { TenantCommercialLicenseRead } from "./commercial-license-read";
import type { SalesPartnerLicenseSnapshot } from "@/lib/sales-partner-commercial-license";

function snap(
  overrides: Partial<SalesPartnerLicenseSnapshot> & {
    status?: SalesPartnerLicenseSnapshot["status"];
  } = {},
): SalesPartnerLicenseSnapshot {
  return {
    program: {
      programId: "22222222-2222-2222-2222-222222222222",
      ownerTenantId: "11111111-1111-1111-1111-111111111111",
      kind: "tenant_commercial",
    },
    status: overrides.status ?? "active",
    source: "paid_subscription",
    licenseLevelKey: overrides.licenseLevelKey ?? "starter",
    maxActiveSellers:
      overrides.maxActiveSellers !== undefined ? overrides.maxActiveSellers : 10,
    activeSellerCount:
      overrides.activeSellerCount !== undefined ? overrides.activeSellerCount : 1,
    expiresAt: overrides.expiresAt ?? null,
  };
}

function active(mayOperate = true): TenantCommercialLicenseRead {
  return { ready: true, mayOperate, snapshot: snap() };
}

{
  const p = presentCommercialEntitlement({
    ready: false,
    mayOperate: false,
    reason: "tenant_required",
  });
  assert.equal(p.ownership, "not_licensed");
  assert.equal(p.capacity.state, "unknown");
  assert.equal(p.capacity.used, null);
  assert.equal(p.capacity.max, null);
}

{
  const p = presentCommercialEntitlement({
    ready: false,
    mayOperate: false,
    reason: "rpc_error",
  });
  assert.equal(p.ownership, "unknown");
  assert.equal(p.capacity.state, "unknown");
}

{
  const p = presentCommercialEntitlement({
    ready: false,
    mayOperate: false,
    reason: "program_not_found",
  });
  assert.equal(p.ownership, "not_licensed");
}

{
  const p = presentCommercialEntitlement(active(true));
  assert.equal(p.ownership, "licensed");
  assert.equal(p.mayOperate, true);
  assert.equal(p.capacity.state, "meter");
  assert.equal(p.capacity.used, 1);
  assert.equal(p.capacity.max, 10);
  assert.equal(p.capacity.licenseLevelKey, "starter");
}

{
  const p = presentCommercialEntitlement({
    ready: true,
    mayOperate: false,
    snapshot: snap({ status: "suspended", activeSellerCount: 2, maxActiveSellers: 10 }),
  });
  assert.equal(p.ownership, "not_licensed");
  assert.equal(p.mayOperate, false);
  assert.equal(p.capacity.state, "meter");
  assert.equal(p.capacity.used, 2);
  assert.equal(p.capacity.max, 10);
  assert.equal(p.capacity.status, "suspended");
}

{
  const p = presentCommercialEntitlement({
    ready: true,
    mayOperate: false,
    snapshot: snap({ status: "expired", maxActiveSellers: null, activeSellerCount: 0 }),
  });
  assert.equal(p.ownership, "not_licensed");
  assert.equal(p.capacity.state, "unknown");
  assert.equal(p.capacity.max, null);
}

assert.equal(commercialOwnershipNeverFromCsp(), "not_licensed");

console.log("commercial-entitlement-presentation.test.ts: ok");
