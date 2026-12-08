/**
 * Shopify adapter — Phase B vertical chain.
 * Official docs: https://shopify.dev/docs
 * Live OAuth/API writes require separate owner YES + merchant app credentials.
 * Local mocks are labeled evidence:"mock" — not sandbox PASS.
 */

import { verifyHmacSha256Hex } from "../event-inbox";
import { extractShopifyAttributionOrderSlice } from "../shopify-privacy-minimize";
import type { CicAdapterContract } from "../types";
import type { CicCommerceAdapter, CicListProductsPage } from "./types";
import { SHOPIFY_REQUESTED_SCOPES } from "./shopify-scopes";
import { SHOPIFY_API_VERSION_DOCUMENTED } from "./shopify-api";

/** Live Admin API helpers stay server-only — dynamic import keeps client bundles clean. */
async function loadShopifyLive() {
  return import("./shopify-live");
}

export { SHOPIFY_REQUESTED_SCOPES, SHOPIFY_API_VERSION_DOCUMENTED };

export const shopifyAdapterContract: CicAdapterContract = {
  providerId: "shopify",
  authorize: "supported",
  revoke: "supported",
  health: "supported",
  listProducts: "supported",
  syncProduct: "supported",
  verifyEvent: "supported",
  normalizeEvent: "supported",
  fetchAuthoritativePayment: "supported",
  listOrders: "supported",
};

/** Synthetic catalog for isolated unit/UI tests — not a Shopify sandbox store. */
export const SHOPIFY_MOCK_PRODUCTS: CicListProductsPage = {
  evidence: "mock",
  cursor: null,
  items: [
    {
      externalProductId: "gid://shopify/Product/1001",
      externalVariantId: "gid://shopify/ProductVariant/2001",
      title: "Example Merino Scarf",
      description: "Synthetic mock product for CIC Phase B tests.",
      imageUrl: null,
      sku: "MOCK-SCARF-01",
      currency: "NOK",
      priceMinor: 49900,
      status: "active",
      sourceVersion: "mock-v1",
    },
    {
      externalProductId: "gid://shopify/Product/1002",
      externalVariantId: "gid://shopify/ProductVariant/2002",
      title: "Example Canvas Tote",
      description: "Synthetic mock product for CIC Phase B tests.",
      imageUrl: null,
      sku: "MOCK-TOTE-01",
      currency: "NOK",
      priceMinor: 29900,
      status: "active",
      sourceVersion: "mock-v1",
    },
  ],
};

export const shopifyAdapter: CicCommerceAdapter = {
  providerId: "shopify",
  contract: shopifyAdapterContract,
  requestedScopes: SHOPIFY_REQUESTED_SCOPES,
  async listProducts(opts) {
    if (opts.mode === "live") {
      const credentials = opts.credentials;
      if (!credentials || credentials.providerId !== "shopify") {
        throw new Error(
          "shopify_live_list_products_requires_vault_bound_credentials",
        );
      }
      const live = await loadShopifyLive();
      const currencyProbe = await live.fetchShopifyShopCurrency(credentials);
      if (!currencyProbe.ok) {
        throw new Error(currencyProbe.detail);
      }
      const page = await live.fetchShopifyLiveProducts({
        credentials,
        cursor: opts.cursor,
        currency: currencyProbe.currency,
      });
      if ("error" in page) throw new Error(page.error);
      return page;
    }
    return SHOPIFY_MOCK_PRODUCTS;
  },
  verifyEvent(opts) {
    return verifyHmacSha256Hex({
      rawBody: opts.rawBody,
      secret: opts.secret,
      signatureHeader: opts.signatureHeader,
    });
  },
  normalizeEvent(opts) {
    try {
      const body = JSON.parse(opts.rawBody) as Record<string, unknown>;
      // Attribution-safe slice only — never map customer email/name/address into CIC events.
      const slice = extractShopifyAttributionOrderSlice(body);
      if ("error" in slice) return { error: "invalid_payload" };
      return {
        canonicalType: slice.paidCaptured ? "order_paid" : "order_created",
        providerEventId: `shopify_order_${slice.externalOrderId}`,
        externalOrderId: slice.externalOrderId,
        externalPaymentId: null,
        economicOrderId: `shopify:${slice.externalOrderId}`,
        currency: slice.currency,
        netEligibleMinor: slice.netEligibleMinor,
        paidCaptured: slice.paidCaptured,
        occurredAt: slice.occurredAt,
      };
    } catch {
      return { error: "invalid_payload" };
    }
  },
  async health(opts) {
    if (opts.mode === "live") {
      const credentials = opts.credentials;
      if (!credentials || credentials.providerId !== "shopify") {
        return {
          ok: false,
          evidence: "live",
          detail: "Live Shopify health requires vault-bound merchant credentials.",
        };
      }
      const live = await loadShopifyLive();
      const probe = await live.probeShopifyLiveHealth(credentials);
      return {
        ok: probe.ok,
        evidence: "live",
        detail: probe.detail,
      };
    }
    return {
      ok: true,
      evidence: "mock",
      detail: "Mock health OK — not a Shopify sandbox verification.",
    };
  },
};
