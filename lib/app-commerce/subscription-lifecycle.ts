/**
 * APP Commerce — subscription lifecycle contracts (fail-closed).
 * Owner-approved commercial rules for Sales Partner licenses.
 * Open YES items remain blocked until owner signs them.
 */

export type SalesPartnerLicenseLevelKey =
  | "starter"
  | "business"
  | "professional"
  | "enterprise"
  | "custom";

export type SubscriptionChangeMode =
  | "immediate_proration"
  | "period_end"
  | "blocked_pending_owner_yes";

export type LicenseLevelCapacity = {
  levelKey: SalesPartnerLicenseLevelKey;
  maxActiveSellers: number | null;
  monthlyNokExVat: number | null;
  autoCheckout: boolean;
};

/** Owner-approved catalog capacities (V5/V6). */
export const SALES_PARTNER_LEVEL_CAPACITY: Record<SalesPartnerLicenseLevelKey, LicenseLevelCapacity> = {
  starter: {
    levelKey: "starter",
    maxActiveSellers: 10,
    monthlyNokExVat: 499,
    autoCheckout: true,
  },
  business: {
    levelKey: "business",
    maxActiveSellers: 50,
    monthlyNokExVat: 1499,
    autoCheckout: true,
  },
  professional: {
    levelKey: "professional",
    maxActiveSellers: 100,
    monthlyNokExVat: 2499,
    autoCheckout: true,
  },
  enterprise: {
    levelKey: "enterprise",
    maxActiveSellers: 250,
    monthlyNokExVat: 4999,
    autoCheckout: true,
  },
  custom: {
    levelKey: "custom",
    maxActiveSellers: null,
    monthlyNokExVat: null,
    autoCheckout: false,
  },
};

export type UpgradeDecision =
  | {
      allowed: true;
      mode: "immediate_proration";
      from: SalesPartnerLicenseLevelKey;
      to: SalesPartnerLicenseLevelKey;
      capacityDelta: number | null;
      noticeRequired: true;
    }
  | {
      allowed: false;
      reason:
        | "same_level"
        | "custom_requires_manual"
        | "target_not_auto_checkout"
        | "downgrade_path"
        | "policy_not_finalized";
    };

export type DowngradeDecision =
  | {
      allowed: true;
      mode: "period_end";
      from: SalesPartnerLicenseLevelKey;
      to: SalesPartnerLicenseLevelKey;
      sellerDeletion: false;
      overCapacityPolicy: "block_new_activations_until_within_cap";
      noticeRequired: true;
    }
  | {
      allowed: false;
      reason:
        | "same_level"
        | "custom_requires_manual"
        | "upgrade_path"
        | "active_sellers_exceed_target_without_owner_yes"
        | "policy_not_finalized";
      activeSellerCount?: number;
      targetCap?: number | null;
    };

export type CancelDecision =
  | {
      allowed: true;
      mode: "period_end";
      accessUntilPeriodEnd: true;
      immediateRevoke: false;
    }
  | {
      allowed: false;
      reason: "policy_not_finalized" | "custom_requires_manual";
    };

const LEVEL_RANK: Record<SalesPartnerLicenseLevelKey, number> = {
  starter: 1,
  business: 2,
  professional: 3,
  enterprise: 4,
  custom: 99,
};

export function decideUpgrade(input: {
  from: SalesPartnerLicenseLevelKey;
  to: SalesPartnerLicenseLevelKey;
}): UpgradeDecision {
  if (input.from === input.to) return { allowed: false, reason: "same_level" };
  if (input.to === "custom" || input.from === "custom") {
    return { allowed: false, reason: "custom_requires_manual" };
  }
  if (!SALES_PARTNER_LEVEL_CAPACITY[input.to].autoCheckout) {
    return { allowed: false, reason: "target_not_auto_checkout" };
  }
  if (LEVEL_RANK[input.to] <= LEVEL_RANK[input.from]) {
    return { allowed: false, reason: "downgrade_path" };
  }
  const fromCap = SALES_PARTNER_LEVEL_CAPACITY[input.from].maxActiveSellers;
  const toCap = SALES_PARTNER_LEVEL_CAPACITY[input.to].maxActiveSellers;
  return {
    allowed: true,
    mode: "immediate_proration",
    from: input.from,
    to: input.to,
    capacityDelta:
      fromCap != null && toCap != null ? toCap - fromCap : null,
    noticeRequired: true,
  };
}

/**
 * Downgrade: never auto-delete sellers.
 * If active sellers exceed target cap → block until owner YES or sellers reduced.
 */
export function decideDowngrade(input: {
  from: SalesPartnerLicenseLevelKey;
  to: SalesPartnerLicenseLevelKey;
  activeSellerCount: number;
  ownerYesOverCapacity?: boolean;
}): DowngradeDecision {
  if (input.from === input.to) return { allowed: false, reason: "same_level" };
  if (input.to === "custom" || input.from === "custom") {
    return { allowed: false, reason: "custom_requires_manual" };
  }
  if (LEVEL_RANK[input.to] >= LEVEL_RANK[input.from]) {
    return { allowed: false, reason: "upgrade_path" };
  }
  const targetCap = SALES_PARTNER_LEVEL_CAPACITY[input.to].maxActiveSellers;
  if (
    targetCap != null &&
    input.activeSellerCount > targetCap &&
    !input.ownerYesOverCapacity
  ) {
    return {
      allowed: false,
      reason: "active_sellers_exceed_target_without_owner_yes",
      activeSellerCount: input.activeSellerCount,
      targetCap,
    };
  }
  return {
    allowed: true,
    mode: "period_end",
    from: input.from,
    to: input.to,
    sellerDeletion: false,
    overCapacityPolicy: "block_new_activations_until_within_cap",
    noticeRequired: true,
  };
}

export function decideCancel(input: {
  levelKey: SalesPartnerLicenseLevelKey;
}): CancelDecision {
  if (input.levelKey === "custom") {
    return { allowed: false, reason: "custom_requires_manual" };
  }
  return {
    allowed: true,
    mode: "period_end",
    accessUntilPeriodEnd: true,
    immediateRevoke: false,
  };
}

/** Capacity notice shown before upgrade checkout. */
export function buildCapacityUpgradeNotice(input: {
  from: SalesPartnerLicenseLevelKey;
  to: SalesPartnerLicenseLevelKey;
}): { headline: string; body: string; maxActiveSellers: number | null } {
  const to = SALES_PARTNER_LEVEL_CAPACITY[input.to];
  return {
    headline: `Upgrade to ${input.to}`,
    body:
      to.maxActiveSellers != null
        ? `New capacity: up to ${to.maxActiveSellers} active sellers. Billing updates immediately with proration.`
        : "Custom capacity requires Platform admin configuration.",
    maxActiveSellers: to.maxActiveSellers,
  };
}

/**
 * Open YES items — still fail-closed until owner signs.
 * Documented for Production readiness pack; not auto-enabled.
 */
export const SUBSCRIPTION_OPEN_YES_ITEMS = [
  {
    id: "YES_DOWNGRADE_WHILE_OVER_CAPACITY",
    status: "open" as const,
    summary:
      "Allow period-end downgrade when active sellers exceed target cap (block new activations only).",
  },
  {
    id: "YES_IMMEDIATE_CANCEL_REVOKE",
    status: "open" as const,
    summary: "Immediate access revoke on cancel (default is period-end access).",
  },
  {
    id: "YES_ANNUAL_BILLING",
    status: "open" as const,
    summary: "Annual billing interval (current catalog is monthly only).",
  },
  {
    id: "YES_PRODUCTION_LIVE_STRIPE_PRICES",
    status: "open" as const,
    summary: "Bind Production Core to live Stripe price/product IDs (sk_live).",
  },
] as const;
