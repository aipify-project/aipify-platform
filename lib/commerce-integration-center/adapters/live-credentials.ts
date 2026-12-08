/**
 * Live adapter credential shapes — leaf types (no vault/OAuth imports).
 */

import type { CicProviderId } from "../types";

export type CicShopifyLiveCredentials = {
  providerId: "shopify";
  shop: string;
  accessToken: string;
  scope: string | null;
};

export type CicWooCommerceLiveCredentials = {
  providerId: "woocommerce";
  storeUrl: string;
  consumerKey: string;
  consumerSecret: string;
  /** Dedicated Woo webhook HMAC secret when merchant configured it. */
  webhookSecret: string | null;
};

export type CicLiveCredentials =
  | CicShopifyLiveCredentials
  | CicWooCommerceLiveCredentials;

export function expectedVaultProviderKey(
  providerId: CicProviderId,
): "shopify" | "woocommerce" | null {
  if (providerId === "shopify") return "shopify";
  if (providerId === "woocommerce") return "woocommerce";
  return null;
}
