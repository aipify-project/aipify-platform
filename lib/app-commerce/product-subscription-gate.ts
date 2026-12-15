/**
 * Product-scoped checkout subscription gate.
 *
 * Commercial contract:
 * - Same product with an active paid entitlement → block duplicate checkout
 *   (upgrade/downgrade uses subscription-change-policy, not a second sub).
 * - Different product → allow independent purchase on the same org/customer.
 * - Internal/non-billable (provider aipify_internal_non_billable) never blocks
 *   ordinary paid product checkout (free-to-paid / multi-product).
 * - Sales Partner commercial duplicates use the commercial license snapshot.
 *
 * Does not open checkout flags, create Stripe objects, or mutate subscriptions.
 */

export type ProductSubscriptionGateInput = {
  productKey: string;
  /** Paid Sales Partner commercial license — product-scoped for sales_partner_commercial. */
  hasActiveCommercialSalesPartnerLicense?: boolean;
  /**
   * Active billable product keys already entitled on this organization
   * (excludes aipify_internal_non_billable). Keys are catalog product_key values.
   */
  activeBillableProductKeys?: readonly string[];
};

export type ProductSubscriptionGateResult =
  | { ok: true }
  | {
      ok: false;
      error: "active_subscription_exists" | "active_commercial_license_exists";
      message: string;
    };

const SALES_PARTNER_PRODUCT_KEY = "sales_partner_commercial";

function normalizeProductKey(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * True when a subscriptions row represents ordinary billable commerce
 * (Stripe-backed or priced), not Aipify internal non-billable lifetime.
 */
export function isBillableCommerceSubscription(row: {
  status?: string | null;
  provider?: string | null;
  price_amount?: number | null;
  product_package_key?: string | null;
}): boolean {
  const status = String(row.status ?? "").toLowerCase();
  if (status !== "active" && status !== "trialing") return false;
  const provider = String(row.provider ?? "").trim().toLowerCase();
  if (provider === "aipify_internal_non_billable") return false;
  return true;
}

export function collectActiveBillableProductKeys(
  rows: ReadonlyArray<{
    status?: string | null;
    provider?: string | null;
    price_amount?: number | null;
    product_package_key?: string | null;
    plan_key?: string | null;
  }>,
): string[] {
  const keys = new Set<string>();
  for (const row of rows) {
    if (!isBillableCommerceSubscription(row)) continue;
    const packageKey = normalizeProductKey(String(row.product_package_key ?? ""));
    if (packageKey) keys.add(packageKey);
  }
  return [...keys];
}

/**
 * Evaluate whether checkout for productKey should be blocked as a same-product
 * duplicate. Cross-product purchases remain allowed.
 */
export function evaluateProductSubscriptionCheckoutGate(
  input: ProductSubscriptionGateInput,
): ProductSubscriptionGateResult {
  const productKey = normalizeProductKey(input.productKey);
  if (!productKey) {
    return { ok: true };
  }

  if (productKey === SALES_PARTNER_PRODUCT_KEY) {
    if (input.hasActiveCommercialSalesPartnerLicense === true) {
      return {
        ok: false,
        error: "active_commercial_license_exists",
        message:
          "This organization already has an active Sales Partner commercial license. Use upgrade or downgrade instead of a duplicate purchase.",
      };
    }
    // No commercial license — allow new SP purchase even if other products exist.
    return { ok: true };
  }

  const active = new Set(
    (input.activeBillableProductKeys ?? []).map(normalizeProductKey).filter(Boolean),
  );
  if (active.has(productKey)) {
    return {
      ok: false,
      error: "active_subscription_exists",
      message:
        "An active subscription for this product already exists. Use upgrade or downgrade instead of a duplicate purchase.",
    };
  }

  return { ok: true };
}
