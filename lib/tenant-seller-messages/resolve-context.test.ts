import assert from "node:assert/strict";
import { resolveTenantSellerMessagesContext } from "./resolve-context";

function rpcClient(payload: unknown) {
  return {
    rpc: async (_fn: string, _args?: Record<string, unknown>) => ({
      data: payload,
      error: null,
    }),
  } as never;
}

async function run(): Promise<void> {
  {
    const r = await resolveTenantSellerMessagesContext(rpcClient(null), "   ");
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, "tenant_required");
  }

  {
    const r = await resolveTenantSellerMessagesContext(rpcClient(null), "org-a");
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.reason, "license_unavailable");
  }

  {
    const org = "11111111-1111-1111-1111-111111111111";
    const r = await resolveTenantSellerMessagesContext(
      rpcClient({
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
      org,
    );
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.equal(r.programId, "22222222-2222-2222-2222-222222222222");
      assert.equal(r.ownerTenantId, org);
    }
  }

  {
    const org = "11111111-1111-1111-1111-111111111111";
    const r = await resolveTenantSellerMessagesContext(
      rpcClient({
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
      org,
    );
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
