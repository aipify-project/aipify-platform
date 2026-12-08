/**
 * Live adapter credential shapes — leaf types (no vault/OAuth imports).
 */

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
};

export type CicLiveCredentials =
  | CicShopifyLiveCredentials
  | CicWooCommerceLiveCredentials;
