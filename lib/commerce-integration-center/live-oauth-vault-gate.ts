/**
 * CIC Shopify + WooCommerce live OAuth / vault activation gate.
 * Fail-closed. Production only via AIPIFY_CORE_ENV=production + named flag.
 * Does not invent credentials; platform Shopify app secrets remain env-configured.
 */

export const CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ENV =
  "CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED" as const;

const COMPILE_DEFAULT = false;

/**
 * True when owner YES cic_shopify_woocommerce_live_oauth_vault_production
 * has been applied as Production env on both aliases.
 */
export function resolveCicLiveOAuthVaultActivated(
  compileTimeDefault: boolean = COMPILE_DEFAULT,
): boolean {
  if (compileTimeDefault === true) return true;
  const aipify = (process.env.AIPIFY_CORE_ENV ?? "").toLowerCase();
  if (aipify !== "production") return false;
  return process.env[CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ENV] === "true";
}

export const CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED =
  resolveCicLiveOAuthVaultActivated(COMPILE_DEFAULT);

/** Platform Shopify Partner app credentials — never log values. */
export function getShopifyPlatformAppEnv(): {
  clientId: string;
  clientSecret: string;
  redirectUri: string | null;
} | null {
  const clientId = (process.env.AIPIFY_SHOPIFY_APP_CLIENT_ID ?? "").trim();
  const clientSecret = (process.env.AIPIFY_SHOPIFY_APP_CLIENT_SECRET ?? "").trim();
  if (!clientId || !clientSecret) return null;
  const redirectUri =
    (process.env.AIPIFY_SHOPIFY_APP_REDIRECT_URI ?? "").trim() || null;
  return { clientId, clientSecret, redirectUri };
}

export const CIC_VAULT_PROVIDER_KEYS = {
  shopify: "shopify",
  woocommerce: "woocommerce",
} as const;
