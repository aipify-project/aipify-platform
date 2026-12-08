/**
 * WooCommerce adapter — Phase B parallel vertical.
 * Official docs: https://developer.woocommerce.com/
 * WordPress alone is not WooCommerce.
 * Live REST/API writes require separate owner YES + store credentials.
 */

import { verifyHmacSha256Hex } from "../event-inbox";
import type { CicAdapterContract } from "../types";
import type { CicCommerceAdapter, CicListProductsPage } from "./types";
import { WOOCOMMERCE_API_VERSION_DOCUMENTED } from "./woocommerce-api";

export { WOOCOMMERCE_API_VERSION_DOCUMENTED };

/** Live REST helpers stay server-only — dynamic import keeps client bundles clean. */
async function loadWooCommerceLive() {
  return import("./woocommerce-live");
}

export const WOOCOMMERCE_REQUESTED_SCOPES = [
  "read_products",
  "read_orders",
  "read_webhooks",
] as const;

export const woocommerceAdapterContract: CicAdapterContract = {
  providerId: "woocommerce",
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

export const WOOCOMMERCE_MOCK_PRODUCTS: CicListProductsPage = {
  evidence: "mock",
  cursor: null,
  items: [
    {
      externalProductId: "501",
      externalVariantId: "501-0",
      title: "Example Ceramic Mug",
      description: "Synthetic mock product for CIC Phase B WooCommerce tests.",
      imageUrl: null,
      sku: "MOCK-MUG-01",
      currency: "NOK",
      priceMinor: 24900,
      status: "active",
      sourceVersion: "mock-v1",
    },
  ],
};

export const woocommerceAdapter: CicCommerceAdapter = {
  providerId: "woocommerce",
  contract: woocommerceAdapterContract,
  requestedScopes: WOOCOMMERCE_REQUESTED_SCOPES,
  async listProducts(opts) {
    if (opts.mode === "live") {
      const credentials = opts.credentials;
      if (!credentials || credentials.providerId !== "woocommerce") {
        throw new Error(
          "woocommerce_live_list_products_requires_vault_bound_credentials",
        );
      }
      const live = await loadWooCommerceLive();
      const health = await live.probeWooCommerceLiveHealth(credentials);
      if (!health.ok) {
        throw new Error(health.detail);
      }
      const currency = health.currency ?? "USD";
      const page = await live.fetchWooCommerceLiveProducts({
        credentials,
        cursor: opts.cursor,
        currency,
      });
      if ("error" in page) throw new Error(page.error);
      return page;
    }
    return WOOCOMMERCE_MOCK_PRODUCTS;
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
      const id = String(body.id ?? "");
      if (!id) return { error: "invalid_payload" };
      const status = String(body.status ?? "");
      const paidCaptured = status === "processing" || status === "completed";
      const currency =
        typeof body.currency === "string" ? body.currency : null;
      const total =
        typeof body.total === "string"
          ? Math.round(Number(body.total) * 100)
          : null;
      return {
        canonicalType: paidCaptured ? "order_paid" : "order_created",
        providerEventId: `woo_order_${id}`,
        externalOrderId: id,
        externalPaymentId:
          typeof body.transaction_id === "string" && body.transaction_id
            ? body.transaction_id
            : null,
        economicOrderId: `woocommerce:${id}`,
        currency,
        netEligibleMinor: Number.isFinite(total) ? total : null,
        paidCaptured,
        occurredAt:
          typeof body.date_created_gmt === "string"
            ? `${body.date_created_gmt}Z`
            : new Date().toISOString(),
      };
    } catch {
      return { error: "invalid_payload" };
    }
  },
  async health(opts) {
    if (opts.mode === "live") {
      const credentials = opts.credentials;
      if (!credentials || credentials.providerId !== "woocommerce") {
        return {
          ok: false,
          evidence: "live",
          detail:
            "Live WooCommerce health requires vault-bound store credentials.",
        };
      }
      const live = await loadWooCommerceLive();
      const probe = await live.probeWooCommerceLiveHealth(credentials);
      return {
        ok: probe.ok,
        evidence: "live",
        detail: probe.detail,
      };
    }
    return {
      ok: true,
      evidence: "mock",
      detail: "Mock health OK — not a WooCommerce sandbox verification.",
    };
  },
};
