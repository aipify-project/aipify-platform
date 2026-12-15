/**
 * Wix CIC adapter — Connect billing + install lifecycle contracts.
 * Live authorize/webhook/crypto remain YES-gated (case 3000519850 clarified).
 */

import type { CicAdapterContract } from "../types";
import type { CicCommerceAdapter, CicListProductsPage } from "./types";
import { WIX_BILLING_APPROVAL } from "@/lib/aipify-connect/wix-billing";

export const WIX_DOCS_URL = "https://dev.wix.com/docs/" as const;

export const wixAdapterContract: CicAdapterContract = {
  providerId: "wix",
  authorize: "supported",
  revoke: "supported",
  health: "supported",
  listProducts: "pending",
  syncProduct: "pending",
  verifyEvent: "supported",
  normalizeEvent: "supported",
  fetchAuthoritativePayment: "unsupported",
  listOrders: "unsupported",
};

export const WIX_MOCK_PRODUCTS: CicListProductsPage = {
  evidence: "mock",
  cursor: null,
  items: [],
};

export const wixAdapter: CicCommerceAdapter = {
  providerId: "wix",
  contract: wixAdapterContract,
  requestedScopes: ["SCOPE.DC.MANAGE-YOUR-APP"],
  async listProducts() {
    throw new Error("wix_list_products_not_authorized");
  },
  verifyEvent() {
    if (!WIX_BILLING_APPROVAL.liveWebhooksAuthorized) return false;
    return false;
  },
  normalizeEvent() {
    return { error: "invalid_payload" };
  },
  async health() {
    return {
      ok: false,
      evidence: "mock",
      detail: WIX_BILLING_APPROVAL.clarificationReceived
        ? "Wix billing rules clarified — live health requires credentials YES."
        : "Wix adapter pending clarification.",
    };
  },
};
