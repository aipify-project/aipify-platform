/**
 * Shared domain / website capacity snapshot — Agent 1 (billing/entitlement) + Agent 2 (APP UI).
 * One contract for Platform license register, Mine produkter, Kompis Web, connections.
 * Unknown is never coerced to 0 or unlimited. Feature owner: CUSTOMER APP read · Agent 1 entitlement.
 */

export type DomainCapacityPoolInput = {
  includedLicenses: number | null;
  purchasedAdditionalLicenses: number | null;
};

export type DomainCapacityUsageInput = {
  /** Active + pending domains that consume a seat. Removed/archived must not be included. */
  usedCount: number | null;
};

export type DomainCapacitySnapshot =
  | {
      state: "known";
      included: number;
      purchasedAdditional: number;
      total: number;
      used: number;
      available: number;
      definition: "included_plus_purchased_additional";
    }
  | {
      state: "unknown";
      reason:
        | "pool_missing"
        | "included_invalid"
        | "purchased_additional_invalid"
        | "used_invalid";
      included: null;
      purchasedAdditional: null;
      total: null;
      used: null;
      available: null;
    };

function nonNegInt(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/**
 * Build the single capacity snapshot used across Platform and APP surfaces.
 * Does not infer capacity from hostname count. Does not invent included base twice.
 */
export function buildDomainCapacitySnapshot(
  pool: DomainCapacityPoolInput | null | undefined,
  usage: DomainCapacityUsageInput | null | undefined,
): DomainCapacitySnapshot {
  if (!pool) {
    return {
      state: "unknown",
      reason: "pool_missing",
      included: null,
      purchasedAdditional: null,
      total: null,
      used: null,
      available: null,
    };
  }
  if (!nonNegInt(pool.includedLicenses)) {
    return {
      state: "unknown",
      reason: "included_invalid",
      included: null,
      purchasedAdditional: null,
      total: null,
      used: null,
      available: null,
    };
  }
  if (!nonNegInt(pool.purchasedAdditionalLicenses)) {
    return {
      state: "unknown",
      reason: "purchased_additional_invalid",
      included: null,
      purchasedAdditional: null,
      total: null,
      used: null,
      available: null,
    };
  }
  if (!usage || !nonNegInt(usage.usedCount)) {
    return {
      state: "unknown",
      reason: "used_invalid",
      included: null,
      purchasedAdditional: null,
      total: null,
      used: null,
      available: null,
    };
  }

  const included = pool.includedLicenses;
  const purchasedAdditional = pool.purchasedAdditionalLicenses;
  const total = included + purchasedAdditional;
  const used = usage.usedCount;
  return {
    state: "known",
    included,
    purchasedAdditional,
    total,
    used,
    available: Math.max(0, total - used),
    definition: "included_plus_purchased_additional",
  };
}

/** Display triple total/used/available — never invents numbers when unknown. */
export function formatDomainCapacityTriple(
  snapshot: DomainCapacitySnapshot,
): { total: number | null; used: number | null; available: number | null; label: string } {
  if (snapshot.state !== "known") {
    return {
      total: null,
      used: null,
      available: null,
      label: "unavailable",
    };
  }
  return {
    total: snapshot.total,
    used: snapshot.used,
    available: snapshot.available,
    label: `${snapshot.total}/${snapshot.used}/${snapshot.available}`,
  };
}
