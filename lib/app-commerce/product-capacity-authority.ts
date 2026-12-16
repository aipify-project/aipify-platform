/**
 * Product capacity authority — separate from agreement duration.
 * Lifetime / monthly / yearly is duration. Capacity comes from the product package
 * (starter/growth/business/enterprise), never from duration alone.
 *
 * Authoritative Core capacity table: public.plans (max_users / max_installations / max_domains).
 * csp_sales_products (sale catalog) has no capacity columns.
 * subscription_packages maps modules/features, not numeric ceilings.
 */

export const PRODUCT_CAPACITY_AUTHORITY = {
  coreTable: "public.plans",
  fields: ["max_users", "max_installations", "max_domains"] as const,
  saleCatalogTable: "csp_sales_products",
  saleCatalogHasCapacity: false,
  subscriptionPackagesTable: "subscription_packages",
  subscriptionPackagesHasNumericCapacity: false,
  tsMirror: "lib/core/plans.ts:PRODUCT_PACKAGES",
} as const;

/** Owner: Kompis base package = Starter ceilings. */
export const KOMPIS_BASE_PRODUCT_PACKAGE = "starter" as const;

export type ProductCapacityPackageKey =
  | "starter"
  | "growth"
  | "business"
  | "enterprise"
  | "unknown";

export type AgreementDurationKey =
  | "lifetime"
  | "monthly"
  | "yearly"
  | "one_time"
  | "trial"
  | "unknown";

/** Verified against Production public.plans (2026-12-05 RO). */
export const CORE_PLAN_CAPACITY_SNAPSHOT = {
  starter: { max_users: 1, max_installations: 1, max_domains: 1 },
  growth: { max_users: 5, max_installations: 3, max_domains: 3 },
  business: { max_users: 25, max_installations: 10, max_domains: 10 },
  enterprise: { max_users: null, max_installations: null, max_domains: null },
  /**
   * Lifetime plan row exists for duration/catalog identity only.
   * Capacity must NOT be read as unlimited from this row for customer entitlements.
   * Assign an explicit productCapacityPackage (e.g. starter) alongside duration=lifetime.
   */
  lifetime: {
    max_users: null,
    max_installations: null,
    max_domains: null,
    capacityMeaning: "not_a_product_package",
  },
} as const;

/**
 * Why TENANT Lifetime can retain prior Business 25/10/10 ceilings:
 * 1) lifetime provision RPC updated plan_key/billing_cycle to lifetime
 *    but did not rewrite max_* columns — prior Business ceilings remained on subscriptions.
 * 2) platform commercial plan assign uses
 *    max_users = coalesce(v_plan.max_users, s.max_users)
 *    so lifetime catalog null keeps the previous row ceilings.
 * 3) license_type was set to 'enterprise' on organization_app_license_state (duration/package conflation).
 */
export const LIFETIME_BUSINESS_CAPACITY_RETENTION_CAUSES = [
  "lifetime_provision_rpc_skips_max_columns",
  "commercial_plan_assign_coalesce_null_keeps_prior_max",
  "license_type_enterprise_conflated_with_lifetime_duration",
] as const;

export const ASSIGNMENT_PATHS_TO_AUDIT = [
  {
    id: "purchase_activation",
    note: "Stripe webhook → subscription / SP license writers must set package capacity from product, not inherit stale max_*.",
  },
  {
    id: "manual_license_activation",
    note: "Platform portal commercial plan assign (202619341…) coalesce(null, prior) retains Business ceilings when target plan max is null.",
  },
  {
    id: "upgrade",
    note: "Upgrade must replace max_* from target package; duration changes must not imply unlimited capacity.",
  },
  {
    id: "customer_create",
    note: "New customer starter/Kompis must land 1/1/1 from public.plans.starter.",
  },
  {
    id: "lifetime_duration_change",
    note: "Changing billing_cycle/plan_key to lifetime must carry an explicit productCapacityPackage; never auto-unlimited.",
  },
] as const;

export type CapacityUsageSnapshot = {
  used: number;
  agreedMax: number;
  overCapacity: boolean;
  /** Over-capacity must not auto-lock or delete; surface for controlled correction. */
  lockoutForbidden: true;
};

export function classifyCapacityUsage(used: number, agreedMax: number): CapacityUsageSnapshot {
  const u = Math.max(0, Math.trunc(used));
  const m = Math.max(0, Math.trunc(agreedMax));
  return {
    used: u,
    agreedMax: m,
    overCapacity: u > m,
    lockoutForbidden: true,
  };
}

/** Usage bar: green &lt;80% · amber 80–99% · red ≥100%. Unknown when max missing. */
export type CapacityUsageTone = "green" | "amber" | "red" | "unknown";

export function capacityUsageTone(used: number, agreedMax: number | null | undefined): CapacityUsageTone {
  if (agreedMax == null || agreedMax <= 0) return "unknown";
  const pct = (Math.max(0, used) / agreedMax) * 100;
  if (pct >= 100) return "red";
  if (pct >= 80) return "amber";
  return "green";
}

/**
 * Resolve display/authority package for capacity meters.
 * Never treat agreementDuration=lifetime as productCapacityPackage=enterprise/unlimited.
 */
export function resolveProductCapacityPackage(input: {
  planKey: string | null | undefined;
  billingCycle: string | null | undefined;
  /** Explicit package when duration is lifetime or plan_key is lifetime. */
  explicitProductPackage?: ProductCapacityPackageKey | null;
}): {
  agreementDuration: AgreementDurationKey;
  productCapacityPackage: ProductCapacityPackageKey;
  lifetimeDoesNotImplyUnlimited: true;
} {
  const plan = (input.planKey ?? "").trim().toLowerCase();
  const cycle = (input.billingCycle ?? "").trim().toLowerCase();
  const agreementDuration: AgreementDurationKey =
    plan === "lifetime" || cycle === "lifetime"
      ? "lifetime"
      : cycle === "yearly" || cycle === "year"
        ? "yearly"
        : cycle === "monthly" || cycle === "month"
          ? "monthly"
          : plan === "trial"
            ? "trial"
            : "unknown";

  const explicit = input.explicitProductPackage;
  if (explicit && explicit !== "unknown") {
    return {
      agreementDuration,
      productCapacityPackage: explicit,
      lifetimeDoesNotImplyUnlimited: true,
    };
  }

  if (plan === "starter" || plan === "growth" || plan === "business" || plan === "enterprise") {
    return {
      agreementDuration,
      productCapacityPackage: plan,
      lifetimeDoesNotImplyUnlimited: true,
    };
  }

  // lifetime / unknown plan_key without explicit package → unknown (not unlimited)
  return {
    agreementDuration,
    productCapacityPackage: "unknown",
    lifetimeDoesNotImplyUnlimited: true,
  };
}
