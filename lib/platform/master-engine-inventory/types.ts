/**
 * Platform Control Center — Master Engine Inventory (PKG-M1 read-only).
 * Feature owner: PLATFORM ADMIN (Agent 5).
 * Consumes sealed @/lib/core/master-registry only — does not fork types.
 */

import type {
  MasterCatalogReadiness,
  MasterCostClass,
  MasterEngineId,
  MasterEngineKind,
  MasterHealthClass,
  MasterRegistryOwnerLayer,
  MasterRuntimeEvidence,
} from "@/lib/core/master-registry";

export type MasterEngineInventoryDisplayRow = {
  id: MasterEngineId;
  title: string;
  kind: MasterEngineKind;
  ownerLayer: MasterRegistryOwnerLayer;
  catalogReadiness: MasterCatalogReadiness;
  runtimeEvidence: MasterRuntimeEvidence;
  healthClass: MasterHealthClass;
  costClass: MasterCostClass;
  dependencyCount: number;
  capabilityLabels: readonly string[];
};

export type MasterEngineOpsLink = {
  id: "languageCenter" | "emailStudio" | "platformHealth" | "communications";
  href: string;
  labelKey: string;
};

export type MasterEngineInventoryLabels = {
  title: string;
  subtitle: string;
  principle: string;
  back: string;
  retry: string;
  loadErrorTitle: string;
  loadErrorMessage: string;
  contractVersion: string;
  generatedAt: string;
  readOnlyNote: string;
  robotsInactiveNote: string;
  sections: {
    inventory: string;
    opsLinks: string;
    summary: string;
  };
  summary: {
    total: string;
    healthy: string;
    unknown: string;
    inactive: string;
    degraded: string;
    error: string;
  };
  columns: {
    engine: string;
    kind: string;
    layer: string;
    readiness: string;
    evidence: string;
    health: string;
    cost: string;
    dependencies: string;
  };
  health: Record<MasterHealthClass, string>;
  evidence: Record<MasterRuntimeEvidence, string>;
  readiness: Record<MasterCatalogReadiness, string>;
  cost: Record<MasterCostClass, string>;
  kind: Record<MasterEngineKind, string>;
  opsLinks: {
    languageCenter: string;
    emailStudio: string;
    platformHealth: string;
    communications: string;
  };
  emptyTitle: string;
  emptyBody: string;
};
