/**
 * Master registry integrity: unique IDs, deps, cycles, capabilities, layers, Level 4.
 */

import { AIPIFY_STRUCTURE_LAYERS } from "@/lib/core/master-structure/types";
import { CONNECT_ROBOT_CAPABILITIES } from "@/lib/aipify-connect/types";
import { MASTER_ENGINE_DESCRIPTORS, MASTER_REPORT_ENGINE_IDS } from "./descriptors";
import type {
  MasterEngineDescriptor,
  MasterEngineId,
  MasterRegistryOwnerLayer,
  MasterRegistryValidationIssue,
} from "./types";

const VALID_LAYERS = new Set<MasterRegistryOwnerLayer>([
  ...AIPIFY_STRUCTURE_LAYERS,
  "embedded",
  "shared_core",
]);

const VALID_CAPS = new Set<string>(["none", ...CONNECT_ROBOT_CAPABILITIES]);

function detectCycles(
  descriptors: readonly MasterEngineDescriptor[],
): MasterEngineId[] {
  const byId = new Map(descriptors.map((d) => [d.id, d] as const));
  const visiting = new Set<MasterEngineId>();
  const visited = new Set<MasterEngineId>();
  const cyclic: MasterEngineId[] = [];

  function dfs(id: MasterEngineId) {
    if (visited.has(id)) return;
    if (visiting.has(id)) {
      cyclic.push(id);
      return;
    }
    visiting.add(id);
    const node = byId.get(id);
    if (node) {
      for (const dep of node.dependencies) {
        dfs(dep);
      }
    }
    visiting.delete(id);
    visited.add(id);
  }

  for (const d of descriptors) dfs(d.id);
  return cyclic;
}

export function validateMasterRegistry(
  descriptors: readonly MasterEngineDescriptor[] = MASTER_ENGINE_DESCRIPTORS,
  requiredIds: readonly MasterEngineId[] = MASTER_REPORT_ENGINE_IDS,
): { ok: boolean; issues: MasterRegistryValidationIssue[] } {
  const issues: MasterRegistryValidationIssue[] = [];
  const seen = new Set<string>();

  for (const d of descriptors) {
    if (seen.has(d.id)) {
      issues.push({
        code: "duplicate_id",
        id: d.id,
        message: `Duplicate master engine id: ${d.id}`,
      });
    }
    seen.add(d.id);

    if (!VALID_LAYERS.has(d.ownerLayer)) {
      issues.push({
        code: "invalid_layer",
        id: d.id,
        message: `Invalid ownerLayer ${d.ownerLayer} on ${d.id}`,
      });
    }

    if (d.maxAutonomousRiskLevel >= 4) {
      issues.push({
        code: "level_4_autonomous",
        id: d.id,
        message: `Level 4 autonomous path prohibited: ${d.id}`,
      });
    }

    for (const cap of d.capabilities) {
      if (!VALID_CAPS.has(cap)) {
        issues.push({
          code: "unknown_capability",
          id: d.id,
          message: `Unknown capability ${cap} on ${d.id}`,
        });
      }
    }

    for (const dep of d.dependencies) {
      if (!seen.has(dep) && !descriptors.some((x) => x.id === dep)) {
        // checked after full pass via byId
      }
    }
  }

  const idSet = new Set(descriptors.map((d) => d.id));
  for (const d of descriptors) {
    for (const dep of d.dependencies) {
      if (!idSet.has(dep)) {
        issues.push({
          code: "unknown_dependency",
          id: d.id,
          message: `${d.id} depends on unknown ${dep}`,
        });
      }
    }
  }

  for (const required of requiredIds) {
    if (!idSet.has(required)) {
      issues.push({
        code: "missing_report_id",
        id: required,
        message: `Report engine id missing from registry: ${required}`,
      });
    }
  }

  for (const id of detectCycles(descriptors)) {
    issues.push({
      code: "dependency_cycle",
      id,
      message: `Dependency cycle involving ${id}`,
    });
  }

  return { ok: issues.length === 0, issues };
}
