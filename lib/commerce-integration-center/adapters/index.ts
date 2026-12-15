import type { CicProviderId } from "../types";
import type { CicCommerceAdapter } from "./types";
import { shopifyAdapter } from "./shopify";
import { woocommerceAdapter } from "./woocommerce";
import { wixAdapter } from "./wix";
import { PENDING_ADAPTERS, listPendingAdapterIds } from "./pending";

export {
  SHOPIFY_API_VERSION_DOCUMENTED,
  SHOPIFY_MOCK_PRODUCTS,
  SHOPIFY_REQUESTED_SCOPES,
  shopifyAdapter,
  shopifyAdapterContract,
} from "./shopify";
export {
  WOOCOMMERCE_API_VERSION_DOCUMENTED,
  WOOCOMMERCE_MOCK_PRODUCTS,
  WOOCOMMERCE_REQUESTED_SCOPES,
  woocommerceAdapter,
  woocommerceAdapterContract,
} from "./woocommerce";
export {
  WIX_DOCS_URL,
  WIX_MOCK_PRODUCTS,
  wixAdapter,
  wixAdapterContract,
} from "./wix";
export { listPendingAdapterIds } from "./pending";
export type {
  CicCommerceAdapter,
  CicListProductsPage,
  CicNormalizedEvent,
} from "./types";

const PHASE_B_ADAPTERS: Partial<Record<CicProviderId, CicCommerceAdapter>> = {
  shopify: shopifyAdapter,
  woocommerce: woocommerceAdapter,
  wix: wixAdapter,
  ...PENDING_ADAPTERS,
};

export function getCicAdapter(
  providerId: CicProviderId,
): CicCommerceAdapter | null {
  return PHASE_B_ADAPTERS[providerId] ?? null;
}

export function assertAllProvidersHaveAdapters(): void {
  const missing = listPendingAdapterIds().filter((id) => !PHASE_B_ADAPTERS[id]);
  if (!PHASE_B_ADAPTERS.shopify || !PHASE_B_ADAPTERS.woocommerce) {
    throw new Error("missing shopify/woocommerce adapters");
  }
  if (missing.length) {
    throw new Error(`missing pending adapters: ${missing.join(",")}`);
  }
}
