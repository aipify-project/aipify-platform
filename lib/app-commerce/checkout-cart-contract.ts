/**
 * Agent 1 — Business & Commercial Engines.
 * Checkout cart / multi-line purchase contract (fail-closed).
 * Does not open paid checkout, create Stripe sessions, or invent prices.
 *
 * Rules from Stripe LIVE + catalog briefs:
 * - Main plan quantity = 1
 * - Compatible add-ons may share billing interval with positive integer quantity
 * - Add-ons cannot purchase alone
 * - Design Pack is one_time and never recurs with subscription
 * - Client monetary values are never trusted
 */

export const CHECKOUT_CART_CONTRACT_ID =
  "agent1.business_commercial.checkout_cart.v1" as const;

export type CheckoutCartBillingInterval = "month" | "year" | "one_time";

export type CheckoutCartLineKind = "main" | "addon" | "one_time_addon";

export type CheckoutCartLineInput = {
  offerId: string;
  productKey: string;
  kind: CheckoutCartLineKind;
  billingInterval: CheckoutCartBillingInterval;
  /** Server-resolved Stripe price id — never trust client money amounts. */
  stripePriceId: string | null;
  quantity: number;
  /** Parent product keys this add-on requires (empty for main). */
  dependsOnProductKeys?: readonly string[];
};

export type CheckoutCartValidationOk = {
  ok: true;
  contractId: typeof CHECKOUT_CART_CONTRACT_ID;
  main: CheckoutCartLineInput;
  subscriptionItems: CheckoutCartLineInput[];
  oneTimeItems: CheckoutCartLineInput[];
  /** Preview totals are never computed here — Stripe/Core owns money. */
  moneyTrustedFromClient: false;
};

export type CheckoutCartValidationError = {
  ok: false;
  contractId: typeof CHECKOUT_CART_CONTRACT_ID;
  reason:
    | "empty_cart"
    | "missing_main"
    | "multiple_mains"
    | "addon_without_main"
    | "main_quantity_invalid"
    | "addon_quantity_invalid"
    | "interval_mismatch"
    | "one_time_cannot_recur"
    | "missing_stripe_price"
    | "dependency_unsatisfied"
    | "addon_alone_forbidden";
  detail?: string;
};

export type CheckoutCartValidationResult =
  | CheckoutCartValidationOk
  | CheckoutCartValidationError;

function isPositiveInt(n: number): boolean {
  return Number.isInteger(n) && n > 0;
}

/**
 * Validate a multi-line commercial cart before any Stripe session create.
 * Fail-closed: callers must still enforce checkout env gates separately.
 */
export function validateCheckoutCart(
  lines: readonly CheckoutCartLineInput[],
): CheckoutCartValidationResult {
  if (!lines.length) {
    return { ok: false, contractId: CHECKOUT_CART_CONTRACT_ID, reason: "empty_cart" };
  }

  const mains = lines.filter((l) => l.kind === "main");
  if (mains.length === 0) {
    const onlyAddons = lines.every(
      (l) => l.kind === "addon" || l.kind === "one_time_addon",
    );
    if (onlyAddons) {
      return {
        ok: false,
        contractId: CHECKOUT_CART_CONTRACT_ID,
        reason: "addon_alone_forbidden",
      };
    }
    return { ok: false, contractId: CHECKOUT_CART_CONTRACT_ID, reason: "missing_main" };
  }
  if (mains.length > 1) {
    return { ok: false, contractId: CHECKOUT_CART_CONTRACT_ID, reason: "multiple_mains" };
  }

  const main = mains[0]!;
  if (main.quantity !== 1) {
    return {
      ok: false,
      contractId: CHECKOUT_CART_CONTRACT_ID,
      reason: "main_quantity_invalid",
      detail: "Main plan quantity must be exactly 1",
    };
  }
  if (main.billingInterval === "one_time") {
    // Main one_time (rare) is allowed as sole main; Design Pack should be one_time_addon.
  }
  if (!main.stripePriceId?.startsWith("price_")) {
    return {
      ok: false,
      contractId: CHECKOUT_CART_CONTRACT_ID,
      reason: "missing_stripe_price",
      detail: main.offerId,
    };
  }

  const subscriptionItems: CheckoutCartLineInput[] = [];
  const oneTimeItems: CheckoutCartLineInput[] = [];

  for (const line of lines) {
    if (!line.stripePriceId?.startsWith("price_")) {
      return {
        ok: false,
        contractId: CHECKOUT_CART_CONTRACT_ID,
        reason: "missing_stripe_price",
        detail: line.offerId,
      };
    }

    if (line.kind === "main") {
      if (line.billingInterval === "one_time") {
        oneTimeItems.push(line);
      } else {
        subscriptionItems.push(line);
      }
      continue;
    }

    if (line.kind === "addon") {
      if (!isPositiveInt(line.quantity)) {
        return {
          ok: false,
          contractId: CHECKOUT_CART_CONTRACT_ID,
          reason: "addon_quantity_invalid",
          detail: line.offerId,
        };
      }
      if (line.billingInterval === "one_time") {
        return {
          ok: false,
          contractId: CHECKOUT_CART_CONTRACT_ID,
          reason: "one_time_cannot_recur",
          detail: `${line.offerId}: use kind one_time_addon`,
        };
      }
      if (
        main.billingInterval !== "one_time" &&
        line.billingInterval !== main.billingInterval
      ) {
        return {
          ok: false,
          contractId: CHECKOUT_CART_CONTRACT_ID,
          reason: "interval_mismatch",
          detail: `${line.offerId} vs ${main.offerId}`,
        };
      }
      const deps = line.dependsOnProductKeys ?? [];
      if (
        deps.length > 0 &&
        !deps.includes(main.productKey)
      ) {
        return {
          ok: false,
          contractId: CHECKOUT_CART_CONTRACT_ID,
          reason: "dependency_unsatisfied",
          detail: `${line.productKey} requires one of [${deps.join(", ")}]`,
        };
      }
      subscriptionItems.push(line);
      continue;
    }

    // one_time_addon (e.g. Design Pack)
    if (line.billingInterval !== "one_time") {
      return {
        ok: false,
        contractId: CHECKOUT_CART_CONTRACT_ID,
        reason: "one_time_cannot_recur",
        detail: line.offerId,
      };
    }
    if (!isPositiveInt(line.quantity) || line.quantity !== 1) {
      return {
        ok: false,
        contractId: CHECKOUT_CART_CONTRACT_ID,
        reason: "addon_quantity_invalid",
        detail: `${line.offerId}: one_time add-on quantity must be 1`,
      };
    }
    const deps = line.dependsOnProductKeys ?? [];
    if (deps.length > 0 && !deps.includes(main.productKey)) {
      return {
        ok: false,
        contractId: CHECKOUT_CART_CONTRACT_ID,
        reason: "dependency_unsatisfied",
        detail: `${line.productKey} requires one of [${deps.join(", ")}]`,
      };
    }
    oneTimeItems.push(line);
  }

  return {
    ok: true,
    contractId: CHECKOUT_CART_CONTRACT_ID,
    main,
    subscriptionItems,
    oneTimeItems,
    moneyTrustedFromClient: false,
  };
}

/** Known Aipify quantity add-on families (catalog keys — Core remains authority). */
export const CHECKOUT_QUANTITY_ADDON_FAMILIES = {
  buddy_business_extra_employee: {
    productKeyHint: "buddy_business_extra_employee",
    capacityDelta: 1,
    quantityMode: "positive_integer" as const,
  },
  buddy_web_extra_domain: {
    productKeyHint: "buddy_web_extra_domain",
    capacityDelta: 1,
    quantityMode: "positive_integer" as const,
  },
  kompis_bedrift_extra_employee: {
    productKeyHint: "kompis_bedrift_extra_employee",
    capacityDelta: 1,
    quantityMode: "positive_integer" as const,
  },
  kompis_web_extra_domain: {
    productKeyHint: "kompis_web_extra_domain",
    capacityDelta: 1,
    quantityMode: "positive_integer" as const,
  },
  extra_employee: {
    productKeyHint: "extra_employee",
    capacityDelta: 1,
    quantityMode: "positive_integer" as const,
  },
  extra_domain: {
    productKeyHint: "extra_domain",
    capacityDelta: 1,
    quantityMode: "positive_integer" as const,
  },
} as const;

const QUANTITY_ADDON_KEY_HINTS: ReadonlySet<string> = new Set(
  Object.values(CHECKOUT_QUANTITY_ADDON_FAMILIES).map((item) => item.productKeyHint),
);

/** True when catalog product key may carry integer quantity > 1 at checkout. */
export function isQuantityPurchaseProductKey(productKey: string): boolean {
  const key = productKey.trim().toLowerCase();
  if (QUANTITY_ADDON_KEY_HINTS.has(key)) return true;
  return (
    key.endsWith("_extra_employee") ||
    key.endsWith("_extra_domain") ||
    key === "extra_employee" ||
    key === "extra_domain"
  );
}

/** Clamp client quantity for authorized add-ons; non-quantity products always return 1. */
export function resolveCheckoutQuantity(productKey: string, requested: unknown): number {
  if (!isQuantityPurchaseProductKey(productKey)) return 1;
  const raw =
    typeof requested === "number"
      ? requested
      : typeof requested === "string"
        ? Number.parseInt(requested, 10)
        : 1;
  if (!Number.isFinite(raw)) return 1;
  return Math.min(50, Math.max(1, Math.trunc(raw)));
}
