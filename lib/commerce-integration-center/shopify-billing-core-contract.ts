/**
 * Shopify App Store × Aipify Core billing contract (Agent 4).
 * Agent 1 owns commercial pricing and central billing/Stripe.
 * Economic activation remains locked — this module never charges.
 */

import {
  SALES_PARTNER_COMMERCIAL_ENTITLEMENT_SOR,
} from "@/lib/sales-partner-commercial-product/entitlement-contract";
import {
  SALES_PARTNER_COMMERCIAL_LEVEL_KEYS,
  SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS,
  type SalesPartnerCommercialLevelKey,
} from "@/lib/sales-partner-commercial-product/constants";

/** Capacity packages shared with Core Sales Partner product (seats only — not prices). */
export const SHOPIFY_SALES_PARTNER_CAPACITY_PACKAGES = [
  { levelKey: "starter", maxActiveSellers: 10 },
  { levelKey: "business", maxActiveSellers: 50 },
  { levelKey: "professional", maxActiveSellers: 100 },
  { levelKey: "enterprise", maxActiveSellers: 250 },
] as const;

export type ShopifySalesPartnerCapacityPackage =
  (typeof SHOPIFY_SALES_PARTNER_CAPACITY_PACKAGES)[number];

/**
 * Default App Store billing strategy until owner YES enables a Shopify Billing bridge.
 * Shopify Billing GraphQL / scopes must remain off under this strategy.
 */
export const SHOPIFY_APP_STORE_BILLING_STRATEGY = {
  id: "aipify_core_only" as const,
  shopifyBillingApi: false,
  stripeCollectionOwner: "agent1" as const,
  entitlementAuthority: SALES_PARTNER_COMMERCIAL_ENTITLEMENT_SOR,
  duplicateSubscriptionsForbidden: true,
  additionalCustomerDatabaseForbidden: true,
  hardcodedPricesForbidden: true,
  economicActivation: false,
  capacityPackages: SHOPIFY_SALES_PARTNER_CAPACITY_PACKAGES,
} as const;

/** Product requirement seat matrix — never use REQUIREMENTS.*.price as live charge. */
export function listShopifySalesPartnerCapacityPackages(): ReadonlyArray<ShopifySalesPartnerCapacityPackage> {
  return SHOPIFY_SALES_PARTNER_CAPACITY_PACKAGES;
}

export function assertCapacityMatchesCoreRequirements(): {
  ok: true;
} | { ok: false; mismatches: string[] } {
  const mismatches: string[] = [];
  for (const pkg of SHOPIFY_SALES_PARTNER_CAPACITY_PACKAGES) {
    const key = pkg.levelKey as Exclude<SalesPartnerCommercialLevelKey, "custom">;
    if (!(SALES_PARTNER_COMMERCIAL_LEVEL_KEYS as readonly string[]).includes(key)) {
      mismatches.push(`unknown_level:${key}`);
      continue;
    }
    const req = SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS[key];
    if (req.maxActiveSellers !== pkg.maxActiveSellers) {
      mismatches.push(
        `${key}:shopify=${pkg.maxActiveSellers}:core=${req.maxActiveSellers}`,
      );
    }
  }
  return mismatches.length === 0 ? { ok: true } : { ok: false, mismatches };
}

export function mayUseShopifyBillingApi(
  strategy: { shopifyBillingApi: boolean } = SHOPIFY_APP_STORE_BILLING_STRATEGY,
): boolean {
  return Boolean(strategy.shopifyBillingApi);
}

/**
 * Entitlement checks for Sales Partner features after Shopify install must use Core SoR —
 * never a Shopify subscription flag alone.
 */
export function shopifyInstallEntitlementAuthority() {
  return {
    licenseSnapshotRpc: SALES_PARTNER_COMMERCIAL_ENTITLEMENT_SOR.licenseSnapshotRpc,
    activationRpc: SALES_PARTNER_COMMERCIAL_ENTITLEMENT_SOR.activationRpc,
    authoritativeTables: SALES_PARTNER_COMMERCIAL_ENTITLEMENT_SOR.authoritativeTables,
    shopifyBillingApi: false,
  } as const;
}
