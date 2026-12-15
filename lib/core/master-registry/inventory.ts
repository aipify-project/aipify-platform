/**
 * Read-only Platform inventory projection — static descriptors + optional runtime overlay.
 * No secrets, no cross-tenant data. Unknown runtime never maps to healthy.
 */

import { MASTER_ENGINE_DESCRIPTORS } from "./descriptors";
import type {
  MasterEngineDescriptor,
  MasterEngineId,
  MasterEngineInventoryRow,
  MasterHealthClass,
  MasterRuntimeEvidence,
} from "./types";
import { MASTER_REGISTRY_CONTRACT_VERSION } from "./types";

export type MasterRuntimeOverlay = {
  id: MasterEngineId;
  runtimeEvidence?: MasterRuntimeEvidence;
  healthClass?: MasterHealthClass;
  lastRunAt?: string | null;
};

/**
 * Fail-closed health: cannot claim healthy when evidence is unknown/unverified/off/partial
 * unless overlay explicitly sets a non-healthy class.
 */
export function resolveInventoryHealth(
  descriptor: MasterEngineDescriptor,
  overlay?: MasterRuntimeOverlay,
): MasterHealthClass {
  if (overlay?.healthClass) {
    const evidenceForGate = overlay.runtimeEvidence ?? descriptor.runtimeEvidence;
    if (
      overlay.healthClass === "healthy" &&
      (evidenceForGate === "unknown" ||
        evidenceForGate === "unverified" ||
        evidenceForGate === "off" ||
        evidenceForGate === "partial")
    ) {
      return "unknown";
    }
    return overlay.healthClass;
  }

  const evidence = overlay?.runtimeEvidence ?? descriptor.runtimeEvidence;
  if (evidence === "off") return "inactive";
  if (evidence === "unknown" || evidence === "unverified") return "unknown";
  if (evidence === "partial") {
    return descriptor.healthClassDefault === "healthy"
      ? "unknown"
      : descriptor.healthClassDefault;
  }
  // verified
  return descriptor.healthClassDefault === "inactive"
    ? "unknown"
    : descriptor.healthClassDefault;
}

export function toMasterEngineInventoryRow(
  descriptor: MasterEngineDescriptor,
  overlay?: MasterRuntimeOverlay,
): MasterEngineInventoryRow {
  const runtimeEvidence = overlay?.runtimeEvidence ?? descriptor.runtimeEvidence;
  return {
    id: descriptor.id,
    version: descriptor.version,
    kind: descriptor.kind,
    title: descriptor.title,
    ownerLayer: descriptor.ownerLayer,
    catalogReadiness: descriptor.catalogReadiness,
    runtimeEvidence,
    healthClass: resolveInventoryHealth(descriptor, overlay),
    costClass: descriptor.costClass,
    capabilities: descriptor.capabilities,
    dependencyIds: descriptor.dependencies,
    secretsExposed: false,
    crossTenantDataExposed: false,
  };
}

export function buildMasterEngineInventory(
  overlays: readonly MasterRuntimeOverlay[] = [],
): {
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
  generatedAt: string;
  engines: MasterEngineInventoryRow[];
} {
  const byId = new Map(overlays.map((o) => [o.id, o] as const));
  return {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    generatedAt: new Date().toISOString(),
    engines: MASTER_ENGINE_DESCRIPTORS.map((d) =>
      toMasterEngineInventoryRow(d, byId.get(d.id)),
    ),
  };
}

/** Fixture for agents: mix of contract-only / off / unknown / verified. */
export function buildMasterInventoryReadModelFixture(): ReturnType<
  typeof buildMasterEngineInventory
> {
  return buildMasterEngineInventory([
    { id: "master.structure", runtimeEvidence: "verified", healthClass: "healthy" },
    { id: "connect.core", runtimeEvidence: "off", healthClass: "inactive" },
    { id: "companion.runtime", runtimeEvidence: "partial", healthClass: "unknown" },
    { id: "booking.calendar", runtimeEvidence: "unknown", healthClass: "unknown" },
    {
      id: "billing.stripe",
      runtimeEvidence: "unverified",
      // Attempted false healthy — must resolve to unknown
      healthClass: "healthy",
    },
  ]);
}
