/**
 * Authoritative Domain License capacity presentation for APP.
 * Distinguishes licensed site slots from registered hostnames and synthetic system domains.
 * Does not invent capacity when the pool read is missing (unknown ≠ zero).
 * www↔apex aliases share one occupying slot for capacity accounting.
 */

import { normalizeRegisteredDomain } from "@/lib/trust/installation";

export type DomainCapacityState =
  | "meter"
  | "unknown"
  | "over_capacity"
  | "unlimited_ceiling";

export type DomainLicenseCapacity = {
  state: DomainCapacityState;
  /** Total licensed slots (included + purchased additional) when known. */
  total: number | null;
  used: number | null;
  available: number | null;
  included: number | null;
  purchasedAdditional: number | null;
  /** Distinct site identities that occupy a slot (pending + active, non-synthetic). */
  occupyingDomainCount: number;
  syntheticDomainCount: number;
  /** Subscription max_domains when readable — plan ceiling, not pool truth alone. */
  planCeiling: number | null;
  notes: Array<
    | "synthetic_primary_excluded"
    | "pool_missing"
    | "pool_fields_invalid"
    | "over_capacity"
    | "plan_ceiling_above_pool"
    | "plan_ceiling_below_pool"
    | "alias_collapsed"
  >;
};

export type DomainCapacityRow = {
  domain: string;
  domain_status?: string | null;
};

/** Synthetic APP bootstrap host — must not consume a customer site slot. */
export function isSyntheticOrganizationDomain(domain: string | null | undefined): boolean {
  const value = typeof domain === "string" ? domain.trim().toLowerCase() : "";
  if (!value) return false;
  return value.endsWith(".aipify.app");
}

/** @deprecated Prefer isSyntheticOrganizationDomain */
export const isSyntheticPlatformDomain = isSyntheticOrganizationDomain;

export function domainOccupiesLicenseSlot(row: DomainCapacityRow): boolean {
  const status = (row.domain_status ?? "").trim().toLowerCase();
  if (status !== "pending" && status !== "active") return false;
  return !isSyntheticOrganizationDomain(row.domain);
}

function occupyingSiteKeys(domains: DomainCapacityRow[]): {
  keys: Set<string>;
  aliasCollapsed: boolean;
} {
  const keys = new Set<string>();
  let rawOccupying = 0;
  for (const row of domains) {
    if (!domainOccupiesLicenseSlot(row)) continue;
    rawOccupying += 1;
    const key = normalizeRegisteredDomain(row.domain);
    if (key) keys.add(key);
  }
  return { keys, aliasCollapsed: rawOccupying > keys.size };
}

export function countSlotOccupyingDomains(domains: DomainCapacityRow[]): number {
  return occupyingSiteKeys(domains).keys.size;
}

export function deriveDomainLicenseCapacity(input: {
  included: number | null | undefined;
  purchasedAdditional: number | null | undefined;
  domains: DomainCapacityRow[];
  /** When set (e.g. customer_domains active+pending), prefer as used over org-domain count. */
  registeredSiteCount?: number | null;
  planCeiling?: number | null;
  poolLoaded: boolean;
}): DomainLicenseCapacity {
  const notes: DomainLicenseCapacity["notes"] = [];
  const syntheticDomainCount = input.domains.filter((row) =>
    isSyntheticOrganizationDomain(row.domain),
  ).length;
  const { keys, aliasCollapsed } = occupyingSiteKeys(input.domains);
  const occupyingFromOrg = keys.size;
  if (aliasCollapsed) notes.push("alias_collapsed");

  // Prefer alias-collapsed org-domain occupancy. Plan/limit used_domains may
  // double-count www↔apex and must not inflate occupied slots.
  const registered =
    input.registeredSiteCount == null || !Number.isFinite(input.registeredSiteCount)
      ? null
      : Math.max(0, Math.trunc(Number(input.registeredSiteCount)));
  const occupyingDomainCount =
    input.domains.length > 0
      ? occupyingFromOrg
      : registered == null
        ? occupyingFromOrg
        : registered;
  if (syntheticDomainCount > 0) notes.push("synthetic_primary_excluded");

  if (!input.poolLoaded) {
    notes.push("pool_missing");
    return {
      state: "unknown",
      total: null,
      used: null,
      available: null,
      included: null,
      purchasedAdditional: null,
      occupyingDomainCount,
      syntheticDomainCount,
      planCeiling: input.planCeiling ?? null,
      notes,
    };
  }

  const includedOk =
    typeof input.included === "number" && Number.isFinite(input.included) && input.included >= 0;
  const purchasedOk =
    typeof input.purchasedAdditional === "number" &&
    Number.isFinite(input.purchasedAdditional) &&
    input.purchasedAdditional >= 0;
  if (!includedOk || !purchasedOk) {
    notes.push("pool_fields_invalid");
    return {
      state: "unknown",
      total: null,
      used: null,
      available: null,
      included: null,
      purchasedAdditional: null,
      occupyingDomainCount,
      syntheticDomainCount,
      planCeiling: input.planCeiling ?? null,
      notes,
    };
  }

  const included = Math.max(0, Math.trunc(Number(input.included)));
  const purchasedAdditional = Math.max(0, Math.trunc(Number(input.purchasedAdditional)));
  const total = included + purchasedAdditional;
  const used = occupyingDomainCount;
  const available = Math.max(0, total - used);
  const planCeiling =
    input.planCeiling == null || !Number.isFinite(input.planCeiling)
      ? null
      : Math.max(0, Number(input.planCeiling));

  if (planCeiling != null && planCeiling > total) notes.push("plan_ceiling_above_pool");
  if (planCeiling != null && planCeiling < total) notes.push("plan_ceiling_below_pool");

  if (used > total) {
    notes.push("over_capacity");
    return {
      state: "over_capacity",
      total,
      used,
      available: 0,
      included,
      purchasedAdditional,
      occupyingDomainCount,
      syntheticDomainCount,
      planCeiling,
      notes,
    };
  }

  return {
    state: "meter",
    total,
    used,
    available,
    included,
    purchasedAdditional,
    occupyingDomainCount,
    syntheticDomainCount,
    planCeiling,
    notes,
  };
}

export function toLicenseSummaryFields(capacity: DomainLicenseCapacity): {
  purchased: number;
  used: number;
  available: number;
  included: number;
  purchased_additional: number;
} | undefined {
  if (capacity.state === "unknown" || capacity.total == null || capacity.used == null) {
    return undefined;
  }
  return {
    purchased: capacity.total,
    used: capacity.used,
    available: capacity.available ?? 0,
    included: capacity.included ?? 0,
    purchased_additional: capacity.purchasedAdditional ?? 0,
  };
}
