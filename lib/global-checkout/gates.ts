/**
 * Public / global checkout gates — fail-closed by default.
 * Never open solely because Stripe keys exist.
 * Production public checkout requires BOTH:
 *   AIPIFY_PUBLIC_CHECKOUT_ENABLED=1
 *   AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED=1
 * TEST/preview additionally requires AIPIFY_APP_COMMERCE_TEST_CHECKOUT=1
 * unless production owner YES is set (production path above).
 */

import {
  resolveAppCommerceCheckoutGate,
  type CommerceCheckoutGate,
  type CommerceEnv,
} from "@/lib/app-commerce/checkout-policy";

export type PublicCheckoutGate = {
  publicCheckoutEnabled: boolean;
  appCommerceGate: CommerceCheckoutGate;
  productionCheckoutClosed: true;
  reasons: string[];
};

/**
 * Hard gate for unauthenticated public checkout.
 * Keeps APP commerce gate as the commercial authority; public is an additional layer.
 */
export function resolvePublicCheckoutGate(
  env: CommerceEnv = process.env
): PublicCheckoutGate {
  const appCommerceGate = resolveAppCommerceCheckoutGate(env);
  const reasons: string[] = [...appCommerceGate.reasons];
  const publicOwnerOpen = env.AIPIFY_PUBLIC_CHECKOUT_ENABLED === "1";
  const publicForceClosed = env.AIPIFY_PUBLIC_CHECKOUT_ENABLED === "0";

  if (publicForceClosed || !publicOwnerOpen) {
    reasons.push("public_checkout_closed");
    return {
      publicCheckoutEnabled: false,
      appCommerceGate,
      productionCheckoutClosed: true,
      reasons,
    };
  }

  if (!appCommerceGate.checkoutEnabled) {
    reasons.push("app_commerce_checkout_closed");
    return {
      publicCheckoutEnabled: false,
      appCommerceGate,
      productionCheckoutClosed: true,
      reasons,
    };
  }

  reasons.push("public_checkout_owner_yes");
  return {
    publicCheckoutEnabled: true,
    appCommerceGate,
    productionCheckoutClosed: true,
    reasons,
  };
}

export function isPublicCheckoutEnabled(env: CommerceEnv = process.env): boolean {
  return resolvePublicCheckoutGate(env).publicCheckoutEnabled;
}
