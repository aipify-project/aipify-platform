/**
 * Prepare authorized connection flows without live OAuth or secrets in chat/logs.
 * Returns redirect metadata / form contracts only — never credentials.
 */

import type { CicProviderId } from "./types";
import { SHOPIFY_REQUESTED_SCOPES } from "./adapters/shopify";
import { WOOCOMMERCE_REQUESTED_SCOPES } from "./adapters/woocommerce";

export type CicAuthorizePrep =
  | {
      providerId: "shopify";
      method: "oauth2";
      liveOAuth: false;
      requestedScopes: readonly string[];
      /** Relative APP callback path — absolute URL built server-side with allowlist. */
      callbackPath: "/api/app/sales-partner/commerce-integrations/oauth/shopify/callback";
      sandboxProof: "mock_only_until_merchant_app_credentials";
      nextStep: "install_merchant_app_then_owner_yes_for_live_oauth";
    }
  | {
      providerId: "woocommerce";
      method: "api_key";
      liveOAuth: false;
      requestedScopes: readonly string[];
      /** Keys collected once via Core vault stream — never returned to client after save. */
      credentialFields: readonly ["storeUrl", "consumerKey", "consumerSecret"];
      sandboxProof: "mock_only_until_vault_credentials";
      nextStep: "save_via_app_portal_integration_secret_stream";
    }
  | {
      providerId: CicProviderId;
      method: "not_prepared";
      liveOAuth: false;
      reason: "adapter_pending_or_payment_dormant";
    };

export function prepareCicAuthorizeFlow(providerId: CicProviderId): CicAuthorizePrep {
  if (providerId === "shopify") {
    return {
      providerId: "shopify",
      method: "oauth2",
      liveOAuth: false,
      requestedScopes: SHOPIFY_REQUESTED_SCOPES,
      callbackPath:
        "/api/app/sales-partner/commerce-integrations/oauth/shopify/callback",
      sandboxProof: "mock_only_until_merchant_app_credentials",
      nextStep: "install_merchant_app_then_owner_yes_for_live_oauth",
    };
  }
  if (providerId === "woocommerce") {
    return {
      providerId: "woocommerce",
      method: "api_key",
      liveOAuth: false,
      requestedScopes: WOOCOMMERCE_REQUESTED_SCOPES,
      credentialFields: ["storeUrl", "consumerKey", "consumerSecret"],
      sandboxProof: "mock_only_until_vault_credentials",
      nextStep: "save_via_app_portal_integration_secret_stream",
    };
  }
  return {
    providerId,
    method: "not_prepared",
    liveOAuth: false,
    reason: "adapter_pending_or_payment_dormant",
  };
}
