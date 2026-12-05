/**
 * Pending provider adapters (Phase B continuation / Phase C prep).
 * Explicit unsupported/pending — live calls throw. No silent success.
 */

import type { CicAdapterContract, CicProviderId } from "../types";
import type { CicCommerceAdapter } from "./types";

const PENDING_IDS: readonly CicProviderId[] = [
  "bigcommerce",
  "magento",
  "wix",
  "squarespace",
  "stripe",
  "paypal",
  "vipps_mobilepay",
  "klarna",
  "square",
  "mollie",
  "wordpress",
  "api_webhooks",
  "universal_tracking",
] as const;

function pendingContract(providerId: CicProviderId): CicAdapterContract {
  return {
    providerId,
    authorize: "pending",
    revoke: "pending",
    health: "pending",
    listProducts: providerId === "wordpress" || providerId === "universal_tracking"
      ? "unsupported"
      : "pending",
    syncProduct:
      providerId === "wordpress" || providerId === "universal_tracking"
        ? "unsupported"
        : "pending",
    verifyEvent: "pending",
    normalizeEvent: "pending",
    fetchAuthoritativePayment:
      providerId === "wordpress" || providerId === "universal_tracking"
        ? "unsupported"
        : "pending",
    listOrders:
      providerId === "wordpress" || providerId === "universal_tracking"
        ? "unsupported"
        : "pending",
  };
}

function buildPendingAdapter(providerId: CicProviderId): CicCommerceAdapter {
  const contract = pendingContract(providerId);
  return {
    providerId,
    contract,
    requestedScopes: [],
    async listProducts() {
      throw new Error(`${providerId}_list_products_not_authorized`);
    },
    verifyEvent() {
      return false;
    },
    normalizeEvent() {
      return { error: "invalid_payload" };
    },
    async health() {
      return {
        ok: false,
        evidence: "mock",
        detail: `${providerId} adapter pending — not sandbox verified.`,
      };
    },
  };
}

export const PENDING_ADAPTERS: Partial<
  Record<CicProviderId, CicCommerceAdapter>
> = Object.fromEntries(
  PENDING_IDS.map((id) => [id, buildPendingAdapter(id)]),
) as Partial<Record<CicProviderId, CicCommerceAdapter>>;

export function listPendingAdapterIds(): readonly CicProviderId[] {
  return PENDING_IDS;
}
