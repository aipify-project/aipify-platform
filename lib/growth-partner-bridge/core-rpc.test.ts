import test from "node:test";
import assert from "node:assert/strict";
import { loadOwnUnifiedSellerSalesLinks, type BridgeRpcClient } from "./core-rpc";

test("loadOwnUnifiedSellerSalesLinks ensures the seller bridge before reading personal-link status", async () => {
  const calls: string[] = [];
  const supabase: BridgeRpcClient = {
    async rpc(name) {
      calls.push(name);
      if (name === "ensure_own_growth_partner_app_profile_from_csp") {
        return {
          data: {
            ok: true,
            created: false,
            link_active: true,
            partner_status: "certified",
            certification_status: "passed",
            primary_link_slug: "north-studio",
          },
          error: null,
        };
      }
      if (name === "get_own_unified_seller_sales_links") {
        return {
          data: {
            ok: true,
            primary_link_slug: "north-studio",
            link_status: "active",
            growth_partner_status: "certified",
            certification_status: "passed",
            bridge_ready: true,
            csp_attribution_links: [],
          },
          error: null,
        };
      }
      return { data: { ok: false, error: "unexpected_rpc" }, error: null };
    },
  };

  const result = await loadOwnUnifiedSellerSalesLinks(supabase);
  assert.deepEqual(calls, [
    "ensure_own_growth_partner_app_profile_from_csp",
    "get_own_unified_seller_sales_links",
  ]);
  assert.equal(result.ready, true);
  if (result.ready) {
    assert.equal(result.data.linkStatus, "active");
    assert.equal(result.data.primaryLinkSlug, "north-studio");
  }
});

test("loadOwnUnifiedSellerSalesLinks still reads current links when ensure is unavailable", async () => {
  const calls: string[] = [];
  const supabase: BridgeRpcClient = {
    async rpc(name) {
      calls.push(name);
      if (name === "ensure_own_growth_partner_app_profile_from_csp") {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
      }
      return {
        data: {
          ok: true,
          primary_link_slug: "north-studio",
          link_status: "disabled",
          bridge_ready: true,
          csp_attribution_links: [],
        },
        error: null,
      };
    },
  };

  const result = await loadOwnUnifiedSellerSalesLinks(supabase);
  assert.deepEqual(calls, [
    "ensure_own_growth_partner_app_profile_from_csp",
    "get_own_unified_seller_sales_links",
  ]);
  assert.equal(result.ready, true);
  if (result.ready) {
    assert.equal(result.data.linkStatus, "disabled");
  }
});
