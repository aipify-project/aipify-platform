import assert from "node:assert/strict";
import { resolveTenantSellerMessagesContext } from "./resolve-context";
import type { SalesPartnerLicenseReadResult } from "@/lib/commercial-billing-sales/license-snapshot";
import { buildSnapshotsForOwnerTenant } from "@/lib/commercial-billing-sales/license-snapshot";

function snapFromPayload(payload: Record<string, unknown>): SalesPartnerLicenseReadResult {
  const org = String(payload.owner_tenant_id ?? "");
  const built = buildSnapshotsForOwnerTenant(
    [{ ...payload, kind: payload.kind ?? payload.program_kind }],
    org,
    new Date("2026-11-29T12:00:00.000Z"),
  );
  if (built.snapshots.length === 0) {
    return { ready: false, failClosed: true, reason: "payload_invalid", purchaseCtaAllowed: false };
  }
  return {
    ready: true,
    ownerTenantId: org,
    snapshots: built.snapshots,
    rejected: built.rejected,
    purchaseCtaAllowed: false,
  };
}

async function run(): Promise<void> {
  {
    const r = await resolveTenantSellerMessagesContext("   ");
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, "tenant_required");
  }

  {
    const r = await resolveTenantSellerMessagesContext("org-a", {
      readLicense: async () => ({
        ready: false,
        failClosed: true,
        reason: "rpc_error",
        purchaseCtaAllowed: false,
      }),
    });
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, "license_unavailable");
  }

  {
    const org = "11111111-1111-1111-1111-111111111111";
    const r = await resolveTenantSellerMessagesContext(org, {
      readLicense: async () =>
        snapFromPayload({
          ok: true,
          owner_tenant_id: org,
          program_id: "22222222-2222-2222-2222-222222222222",
          kind: "tenant_commercial",
          status: "active",
          source: "paid_subscription",
          license_level_key: "growth",
          max_active_sellers: 5,
          active_seller_count: 0,
          expires_at: null,
        }),
    });
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.equal(r.programId, "22222222-2222-2222-2222-222222222222");
      assert.equal(r.ownerTenantId, org);
    }
  }

  {
    const org = "11111111-1111-1111-1111-111111111111";
    const r = await resolveTenantSellerMessagesContext(org, {
      readLicense: async () =>
        snapFromPayload({
          ok: true,
          owner_tenant_id: org,
          program_id: "22222222-2222-2222-2222-222222222222",
          kind: "tenant_commercial",
          status: "expired",
          source: "paid_subscription",
          license_level_key: "growth",
          max_active_sellers: 5,
          active_seller_count: 0,
          expires_at: "2026-02-01T00:00:00.000Z",
        }),
    });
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
