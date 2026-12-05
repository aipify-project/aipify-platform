/**
 * Agent 4 — Shopify channel billing boundary.
 * Do not assume direct Stripe is allowed in Shopify App Store.
 * Same Core entitlement model; one payment authority per subscription; no double billing.
 * This job does not modify Shopify app, UnoNight, or WooCommerce.
 */

export type BillingChannelAuthority = "stripe_direct" | "shopify_billing" | "unset";

export const AGENT4_SHOPIFY_BILLING_CHANNEL_CONTRACT = {
  owner: "agent1_core_entitlement",
  channelOwner: "agent4_shopify_surface",
  status: "CONTRACT_ONLY_NOT_WIRED",
  rules: {
    clarifyAppStoreBillingRequirementBeforeConnectingChannel: true,
    sameCoreAccessModelForShopifyBillingAndDirectStripe: true,
    onePaymentAuthorityPerSubscription: true,
    protectAgainstDoubleBilling: true,
    doNotAssumeDirectStripeAllowedInShopifyAppStore: true,
  },
  forbiddenInThisJob: [
    "shopify_app_code_changes",
    "unonight_changes",
    "woocommerce_changes",
    "new_marketplace_integrations",
    "live_shopify_billing_activation",
  ] as const,
  resolveAuthority(input: {
    channel: BillingChannelAuthority;
    existingAuthority: BillingChannelAuthority;
  }): {
    ok: boolean;
    authority: BillingChannelAuthority;
    reason: string;
  } {
    if (input.channel === "unset") {
      return { ok: false, authority: "unset", reason: "channel_unset" };
    }
    if (
      input.existingAuthority !== "unset" &&
      input.existingAuthority !== input.channel
    ) {
      return {
        ok: false,
        authority: input.existingAuthority,
        reason: "dual_billing_authority_rejected",
      };
    }
    return {
      ok: true,
      authority: input.channel,
      reason: "single_authority_accepted",
    };
  },
  doubleBillingGuard(input: {
    stripeSubscriptionActive: boolean;
    shopifyBillingActive: boolean;
  }): { allowed: boolean; reason: string } {
    if (input.stripeSubscriptionActive && input.shopifyBillingActive) {
      return { allowed: false, reason: "dual_active_billing_blocked" };
    }
    return { allowed: true, reason: "single_or_none" };
  },
} as const;

export type Agent4ShopifyBillingChannelContract =
  typeof AGENT4_SHOPIFY_BILLING_CHANNEL_CONTRACT;
