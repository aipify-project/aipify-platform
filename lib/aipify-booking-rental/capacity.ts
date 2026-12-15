/**
 * Object-capacity enforcement — bookable objects (Booking) / rental assets (Rental).
 * Atomic enablement guard in-memory for fixtures; durable SQL remains YES-gated.
 */

import {
  CAPACITY_TIER_BOUNDS,
  type BookableObject,
  type CapacityTier,
  type ProductEntitlementState,
  type AipifyBookableProductKey,
} from "./types";

export function tierForObjectCount(count: number): CapacityTier | null {
  if (count < 1) return null;
  for (const bound of CAPACITY_TIER_BOUNDS) {
    if (bound.maxObjects == null) {
      if (count >= bound.minObjects) return bound.tier;
      continue;
    }
    if (count >= bound.minObjects && count <= bound.maxObjects) return bound.tier;
  }
  return "enterprise_plus";
}

export function maxObjectsForTier(tier: CapacityTier): number | null {
  const bound = CAPACITY_TIER_BOUNDS.find((b) => b.tier === tier);
  return bound?.maxObjects ?? null;
}

export function countsTowardCapacity(object: BookableObject): boolean {
  return object.status === "active" || object.status === "blocked_maintenance";
}

export function countActiveObjects(
  objects: readonly BookableObject[],
  productKey: AipifyBookableProductKey,
  tenantId: string,
): number {
  const ids = new Set<string>();
  for (const o of objects) {
    if (o.tenantId !== tenantId || o.productKey !== productKey) continue;
    if (!countsTowardCapacity(o)) continue;
    ids.add(o.canonicalResourceId);
  }
  return ids.size;
}

export type CapacityEnableResult =
  | { ok: true; nextCount: number; remaining: number | null }
  | {
      ok: false;
      reason:
        | "entitlement_inactive"
        | "capacity_exceeded"
        | "tenant_mismatch"
        | "duplicate_canonical"
        | "enterprise_plus_quote_required";
      currentCount: number;
      maxObjects: number | null;
    };

/**
 * Guard enablement / import / restore into active capacity.
 * Drafts do not consume; archived cannot enable without restore path.
 */
export function assertCanEnableObject(input: {
  entitlement: ProductEntitlementState;
  objects: readonly BookableObject[];
  candidate: BookableObject;
}): CapacityEnableResult {
  const { entitlement, objects, candidate } = input;
  if (candidate.tenantId !== entitlement.tenantId) {
    return {
      ok: false,
      reason: "tenant_mismatch",
      currentCount: 0,
      maxObjects: entitlement.maxObjects,
    };
  }
  if (candidate.productKey !== entitlement.productKey) {
    return {
      ok: false,
      reason: "tenant_mismatch",
      currentCount: 0,
      maxObjects: entitlement.maxObjects,
    };
  }
  if (!entitlement.active) {
    return {
      ok: false,
      reason: "entitlement_inactive",
      currentCount: countActiveObjects(objects, entitlement.productKey, entitlement.tenantId),
      maxObjects: entitlement.maxObjects,
    };
  }
  if (entitlement.tier === "enterprise_plus" && entitlement.maxObjects == null) {
    return {
      ok: false,
      reason: "enterprise_plus_quote_required",
      currentCount: countActiveObjects(objects, entitlement.productKey, entitlement.tenantId),
      maxObjects: null,
    };
  }

  const already = objects.some(
    (o) =>
      o.tenantId === candidate.tenantId &&
      o.productKey === candidate.productKey &&
      o.canonicalResourceId === candidate.canonicalResourceId &&
      countsTowardCapacity(o) &&
      o.objectId !== candidate.objectId,
  );
  if (already && countsTowardCapacity(candidate)) {
    // Same canonical already counted — enabling another listing alias does not add capacity.
    return {
      ok: true,
      nextCount: countActiveObjects(objects, entitlement.productKey, entitlement.tenantId),
      remaining:
        entitlement.maxObjects == null
          ? null
          : Math.max(
              0,
              entitlement.maxObjects -
                countActiveObjects(objects, entitlement.productKey, entitlement.tenantId),
            ),
    };
  }

  const current = countActiveObjects(objects, entitlement.productKey, entitlement.tenantId);
  const willAdd =
    countsTowardCapacity(candidate) &&
    !objects.some(
      (o) =>
        o.objectId === candidate.objectId && countsTowardCapacity(o),
    ) &&
    !objects.some(
      (o) =>
        o.canonicalResourceId === candidate.canonicalResourceId &&
        o.productKey === candidate.productKey &&
        o.tenantId === candidate.tenantId &&
        countsTowardCapacity(o),
    );

  const next = current + (willAdd ? 1 : 0);
  if (entitlement.maxObjects != null && next > entitlement.maxObjects) {
    return {
      ok: false,
      reason: "capacity_exceeded",
      currentCount: current,
      maxObjects: entitlement.maxObjects,
    };
  }
  return {
    ok: true,
    nextCount: next,
    remaining: entitlement.maxObjects == null ? null : entitlement.maxObjects - next,
  };
}

/** Concurrent enablement simulation — sixth Solo object denied. */
export function enableObjectsConcurrently(input: {
  entitlement: ProductEntitlementState;
  existing: BookableObject[];
  candidates: BookableObject[];
}): { accepted: BookableObject[]; denied: BookableObject[] } {
  const working = [...input.existing];
  const accepted: BookableObject[] = [];
  const denied: BookableObject[] = [];
  for (const candidate of input.candidates) {
    const gate = assertCanEnableObject({
      entitlement: input.entitlement,
      objects: working,
      candidate,
    });
    if (!gate.ok) {
      denied.push(candidate);
      continue;
    }
    working.push(candidate);
    accepted.push(candidate);
  }
  return { accepted, denied };
}

export function capacityUsageTone(used: number, max: number | null): "green" | "amber" | "red" | "unknown" {
  if (max == null || max <= 0) return "unknown";
  const pct = (used / max) * 100;
  if (pct >= 100) return "red";
  if (pct >= 80) return "amber";
  return "green";
}
