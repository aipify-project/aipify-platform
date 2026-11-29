import assert from "node:assert/strict";
import { resolveTenantSellerMessagesContext } from "./resolve-context";
import type { TenantCommercialLicenseRead } from "@/lib/sales-partner-commercial-product/commercial-license-read";
import type { SalesPartnerLicenseSnapshot } from "@/lib/sales-partner-commercial-license";

function snap(partial: Partial<SalesPartnerLicenseSnapshot> & { programId: string; ownerTenantId: string }): SalesPartnerLicenseSnapshot {
  return {
    program: {
      programId: partial.programId,
      ownerTenantId: partial.ownerTenantId,
      kind: "tenant_commercial",
    },
    status: partial.status ?? "active",
    source: partial.source ?? "paid_subscription",
    licenseLevelKey: partial.licenseLevelKey ?? "starter",
    maxActiveSellers: partial.maxActiveSellers ?? 10,
    activeSellerCount: partial.activeSellerCount ?? 0,
    expiresAt: partial.expiresAt ?? null,
  };
}

async function run(): Promise<void> {
  {
    const r = await resolveTenantSellerMessagesContext(null, "   ", async () => ({
      ready: false,
      mayOperate: false,
      reason: "tenant_required",
    }));
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, "tenant_required");
  }

  {
    const r = await resolveTenantSellerMessagesContext(null, "org-a", async () => ({
      ready: false,
      mayOperate: false,
      reason: "rpc_error",
    }));
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, "license_unavailable");
  }

  {
    const org = "11111111-1111-1111-1111-111111111111";
    const programId = "22222222-2222-2222-2222-222222222222";
    const reader = async (): Promise<TenantCommercialLicenseRead> => ({
      ready: true,
      mayOperate: true,
      snapshot: snap({ programId, ownerTenantId: org }),
    });
    const r = await resolveTenantSellerMessagesContext(null, org, reader);
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.equal(r.programId, programId);
      assert.equal(r.ownerTenantId, org);
    }
  }

  {
    const org = "11111111-1111-1111-1111-111111111111";
    const reader = async (): Promise<TenantCommercialLicenseRead> => ({
      ready: true,
      mayOperate: false,
      snapshot: snap({
        programId: "22222222-2222-2222-2222-222222222222",
        ownerTenantId: org,
        status: "expired",
      }),
    });
    const r = await resolveTenantSellerMessagesContext(null, org, reader);
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, "license_inactive");
  }
}

run()
  .then(() => {
    console.log("resolve-context.test.ts: ok");
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
