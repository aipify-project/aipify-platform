/**
 * Read-only inventory projection for Platform Control Center.
 * Fail-closed: never surface healthy when evidence is weak.
 */

import type { AipifyStatusIconId } from "@/lib/design/icons/status-icons";
import {
  MASTER_REGISTRY_CONTRACT_VERSION,
  buildMasterEngineInventory,
  type MasterEngineInventoryRow,
  type MasterHealthClass,
  type MasterRuntimeOverlay,
} from "@/lib/core/master-registry";
import type { MasterEngineInventoryDisplayRow } from "./types";

export type MasterEngineInventorySummary = {
  total: number;
  healthy: number;
  unknown: number;
  inactive: number;
  degraded: number;
  error: number;
  paused: number;
};

export type MasterEngineInventoryViewModel = {
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
  generatedAt: string;
  summary: MasterEngineInventorySummary;
  engines: MasterEngineInventoryDisplayRow[];
  secretsExposed: false;
  crossTenantDataExposed: false;
  robotsActivated: false;
};

/** Map registry health to status icon — unknown never maps to success. */
export function healthClassToStatusIcon(health: MasterHealthClass): AipifyStatusIconId {
  switch (health) {
    case "healthy":
      return "status.success";
    case "degraded":
    case "paused":
      return "status.attention";
    case "error":
      return "status.error";
    case "inactive":
      return "status.inactive";
    case "unknown":
    default:
      return "status.unknown";
  }
}

function toDisplayRow(row: MasterEngineInventoryRow): MasterEngineInventoryDisplayRow {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    ownerLayer: row.ownerLayer,
    catalogReadiness: row.catalogReadiness,
    runtimeEvidence: row.runtimeEvidence,
    healthClass: row.healthClass,
    costClass: row.costClass,
    dependencyCount: row.dependencyIds.length,
    capabilityLabels: row.capabilities.map(String),
  };
}

function summarize(engines: readonly MasterEngineInventoryDisplayRow[]): MasterEngineInventorySummary {
  const summary: MasterEngineInventorySummary = {
    total: engines.length,
    healthy: 0,
    unknown: 0,
    inactive: 0,
    degraded: 0,
    error: 0,
    paused: 0,
  };
  for (const e of engines) {
    if (e.healthClass === "healthy") summary.healthy += 1;
    else if (e.healthClass === "unknown") summary.unknown += 1;
    else if (e.healthClass === "inactive") summary.inactive += 1;
    else if (e.healthClass === "degraded") summary.degraded += 1;
    else if (e.healthClass === "error") summary.error += 1;
    else if (e.healthClass === "paused") summary.paused += 1;
  }
  return summary;
}

/**
 * Assert fail-closed inventory rule for Platform UI.
 * Returns false if any row claims healthy with weak runtime evidence.
 */
export function assertNoFalseHealthy(
  engines: readonly Pick<MasterEngineInventoryDisplayRow, "healthClass" | "runtimeEvidence">[],
): boolean {
  for (const e of engines) {
    if (e.healthClass !== "healthy") continue;
    if (
      e.runtimeEvidence === "unknown" ||
      e.runtimeEvidence === "unverified" ||
      e.runtimeEvidence === "off" ||
      e.runtimeEvidence === "partial"
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Build Platform inventory view model from sealed registry.
 * Default overlays empty — honest unknown until ops supply verified evidence.
 */
export function buildMasterEngineInventoryViewModel(
  overlays: readonly MasterRuntimeOverlay[] = [],
): MasterEngineInventoryViewModel {
  const inventory = buildMasterEngineInventory(overlays);
  const engines = inventory.engines.map(toDisplayRow);
  if (!assertNoFalseHealthy(engines)) {
    throw new Error(
      "Master engine inventory refused false healthy status — fix overlays or registry defaults.",
    );
  }
  return {
    contractVersion: inventory.contractVersion,
    generatedAt: inventory.generatedAt,
    summary: summarize(engines),
    engines,
    secretsExposed: false,
    crossTenantDataExposed: false,
    robotsActivated: false,
  };
}
