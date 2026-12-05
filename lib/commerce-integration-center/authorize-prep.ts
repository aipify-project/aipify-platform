/**
 * Prepare authorized connection flows without secrets in chat/logs.
 * Returns redirect metadata / form contracts only — never credentials.
 */

import type { CicProviderId } from "./types";
import { SHOPIFY_REQUESTED_SCOPES } from "./adapters/shopify";
import { WOOCOMMERCE_REQUESTED_SCOPES } from "./adapters/woocommerce";
import {
  CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED,
  getShopifyPlatformAppEnv,
} from "./live-oauth-vault-gate";

export type CicAuthorizePrep =
  | {
      providerId: "shopify";
      method: "oauth2";
      liveOAuth: boolean;
      requestedScopes: readonly string[];
      /** Relative APP callback path — absolute URL built server-side with allowlist. */
      callbackPath: "/api/app/sales-partner/commerce-integrations/oauth/shopify/callback";
      startPath: "/api/app/sales-partner/commerce-integrations/oauth/shopify/start";
      platformAppConfigured: boolean;
      sandboxProof: "mock_only_until_merchant_app_credentials" | "live_oauth_authorized";
      nextStep:
        | "install_merchant_app_then_owner_yes_for_live_oauth"
        | "owner_login_merchant_consent_then_oauth";
    }
  | {
      providerId: "woocommerce";
      method: "api_key";
      liveOAuth: boolean;
      requestedScopes: readonly string[];
      /** Keys collected once via Core vault stream — never returned to client after save. */
      credentialFields: readonly ["storeUrl", "consumerKey", "consumerSecret"];
      vaultSavePath: "/api/app/sales-partner/commerce-integrations/vault/woocommerce/save";
      sandboxProof: "mock_only_until_vault_credentials" | "live_vault_authorized";
      nextStep:
        | "save_via_app_portal_integration_secret_stream"
        | "owner_login_merchant_keys_via_vault_stream";
    }
  | {
      providerId: CicProviderId;
      method: "not_prepared";
      liveOAuth: false;
      reason: "adapter_pending_or_payment_dormant";
    };

export function prepareCicAuthorizeFlow(providerId: CicProviderId): CicAuthorizePrep {
  const live = CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED;

  if (providerId === "shopify") {
    return {
      providerId: "shopify",
      method: "oauth2",
      liveOAuth: live,
      requestedScopes: SHOPIFY_REQUESTED_SCOPES,
      callbackPath:
        "/api/app/sales-partner/commerce-integrations/oauth/shopify/callback",
      startPath: "/api/app/sales-partner/commerce-integrations/oauth/shopify/start",
      platformAppConfigured: getShopifyPlatformAppEnv() != null,
      sandboxProof: live
        ? "live_oauth_authorized"
        : "mock_only_until_merchant_app_credentials",
      nextStep: live
        ? "owner_login_merchant_consent_then_oauth"
        : "install_merchant_app_then_owner_yes_for_live_oauth",
    };
  }
  if (providerId === "woocommerce") {
    return {
      providerId: "woocommerce",
      method: "api_key",
      liveOAuth: live,
      requestedScopes: WOOCOMMERCE_REQUESTED_SCOPES,
      credentialFields: ["storeUrl", "consumerKey", "consumerSecret"],
      vaultSavePath:
        "/api/app/sales-partner/commerce-integrations/vault/woocommerce/save",
      sandboxProof: live
        ? "live_vault_authorized"
        : "mock_only_until_vault_credentials",
      nextStep: live
        ? "owner_login_merchant_keys_via_vault_stream"
        : "save_via_app_portal_integration_secret_stream",
    };
  }
  return {
    providerId,
    method: "not_prepared",
    liveOAuth: false,
    reason: "adapter_pending_or_payment_dormant",
  };
}
