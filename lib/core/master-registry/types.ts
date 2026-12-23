/**
 * Master Engine Registry — PKG-M0 shared foundation.
 * Owner: Agent 2 (Core). Other agents consume sealed exports only.
 * Static descriptors ≠ runtime health. Unknown is never healthy/active.
 */

import type { AipifyStructureLayer } from "@/lib/core/master-structure/types";
import type { ConnectRobotCapability } from "@/lib/aipify-connect/types";
import type { ActionLevel } from "@/lib/trust-action/levels";

/**
 * Contract version 1.1.0 — additive MasterEngineId expansion + CAPABILITY kind.
 * Existing 1.0.0 consumers remain compatible (exports additive only).
 */
export const MASTER_REGISTRY_CONTRACT_VERSION = "1.1.0" as const;

/** Compatible consumer pins — 1.0.0 readers may continue; prefer current version. */
export const MASTER_REGISTRY_COMPATIBLE_CONTRACT_VERSIONS = [
  "1.0.0",
  "1.1.0",
] as const;

export function isCompatibleMasterRegistryContractVersion(
  version: string,
): boolean {
  return (MASTER_REGISTRY_COMPATIBLE_CONTRACT_VERSIONS as readonly string[]).includes(
    version,
  );
}

export const MASTER_ENGINE_KINDS = [
  "ENGINE",
  "MODULE",
  "CAPABILITY",
  "FUTURE",
] as const;
export type MasterEngineKind = (typeof MASTER_ENGINE_KINDS)[number];

/** Static catalog readiness — not LIVE proof. */
export const MASTER_CATALOG_READINESS = [
  "contract_only",
  "configured",
  "enabled",
  "paused",
  "deprecated",
  "unknown",
] as const;
export type MasterCatalogReadiness = (typeof MASTER_CATALOG_READINESS)[number];

/** Runtime evidence — never infer from deploy alone. */
export const MASTER_RUNTIME_EVIDENCE = [
  "verified",
  "partial",
  "unverified",
  "unknown",
  "off",
] as const;
export type MasterRuntimeEvidence = (typeof MASTER_RUNTIME_EVIDENCE)[number];

export const MASTER_HEALTH_CLASSES = [
  "unknown",
  "healthy",
  "degraded",
  "paused",
  "inactive",
  "error",
] as const;
export type MasterHealthClass = (typeof MASTER_HEALTH_CLASSES)[number];

export const MASTER_COST_CLASSES = [
  "negligible",
  "low",
  "moderate",
  "high",
  "metered_external",
  "unknown",
] as const;
export type MasterCostClass = (typeof MASTER_COST_CLASSES)[number];

export type MasterRegistryOwnerLayer =
  | AipifyStructureLayer
  | "embedded"
  | "shared_core";

export type MasterEngineId =
  | "connect.core"
  | "install.engine"
  | "website.cms"
  | "website.kompis.public"
  | "kompis.bedrift"
  | "business.dna"
  | "companion.runtime"
  | "commerce.cic"
  | "billing.stripe"
  | "attribution.tracking"
  | "page.studio.sales_partner"
  | "booking.calendar"
  | "communication.ops"
  | "trust.action"
  | "skills.skillos"
  | "learning.employee_knowledge"
  | "presence.command_center"
  | "master.structure"
  /** Agent 1 commercial four IDs (#971) — sealed in V2. */
  | "commercial.packages"
  | "product.catalog"
  | "sales_partner.commercial"
  | "global.checkout"
  /** Agent 5 academy gap (#974 contribution) — sealed in V2. */
  | "academy.certifications";

export type MasterCapabilityRef = ConnectRobotCapability | "none";

export type MasterEngineDescriptor = {
  id: MasterEngineId;
  version: string;
  kind: MasterEngineKind;
  title: string;
  ownerLayer: MasterRegistryOwnerLayer;
  /** Primary code roots — evidence paths, not exhaustive. */
  sourcePaths: readonly string[];
  dependencies: readonly MasterEngineId[];
  capabilities: readonly MasterCapabilityRef[];
  /** Max Trust Action risk for autonomous path; 4 always prohibited for AI. */
  maxAutonomousRiskLevel: ActionLevel;
  permittedActionsSummary: string;
  catalogReadiness: MasterCatalogReadiness;
  runtimeEvidence: MasterRuntimeEvidence;
  healthClassDefault: MasterHealthClass;
  costClass: MasterCostClass;
  evidenceRefs: readonly string[];
  notes?: string;
};

/** Redacted Platform inventory row — static + optional runtime overlay. */
export type MasterEngineInventoryRow = {
  id: MasterEngineId;
  version: string;
  kind: MasterEngineKind;
  title: string;
  ownerLayer: MasterRegistryOwnerLayer;
  catalogReadiness: MasterCatalogReadiness;
  runtimeEvidence: MasterRuntimeEvidence;
  /** Never claim healthy when runtimeEvidence is unknown/unverified/off. */
  healthClass: MasterHealthClass;
  costClass: MasterCostClass;
  capabilities: readonly MasterCapabilityRef[];
  dependencyIds: readonly MasterEngineId[];
  secretsExposed: false;
  crossTenantDataExposed: false;
};

export type MasterRegistryValidationIssue = {
  code:
    | "duplicate_id"
    | "unknown_dependency"
    | "dependency_cycle"
    | "unknown_capability"
    | "invalid_layer"
    | "level_4_autonomous"
    | "missing_report_id";
  id?: string;
  message: string;
};
