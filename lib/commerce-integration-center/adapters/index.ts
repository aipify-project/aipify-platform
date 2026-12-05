import type { CicProviderId } from "../types";
import type { CicCommerceAdapter } from "./types";
import { shopifyAdapter } from "./shopify";
import { woocommerceAdapter } from "./woocommerce";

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
export type {
  CicCommerceAdapter,
  CicListProductsPage,
  CicNormalizedEvent,
} from "./types";

const PHASE_B_ADAPTERS: Partial<Record<CicProviderId, CicCommerceAdapter>> = {
  shopify: shopifyAdapter,
  woocommerce: woocommerceAdapter,
};

export function getCicAdapter(
  providerId: CicProviderId,
): CicCommerceAdapter | null {
  return PHASE_B_ADAPTERS[providerId] ?? null;
}
