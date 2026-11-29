/**
 * Runtime inventory for Platform Skills Marketplace drift/support skills (Agent 3).
 * Does not trust static "Operational" alone — classifies by code callers + schema hints.
 * Agent 2 owns nav/marketplace cleanup. No deletion without exact owner YES.
 */

import { SKILL_REGISTRY, getSkillById } from "@/lib/core/skills/registry";
import type { SkillDefinition } from "@/lib/core/skills/types";

export type SkillRuntimeDisposition =
  | "keep_integrate"
  | "hide_from_marketplace"
  | "archive_candidate"
  | "delete_candidate_needs_yes";

export type SkillRuntimeInventoryRow = {
  skillId: string;
  displayName: string;
  registryStatus: SkillDefinition["status"] | "missing_from_registry";
  disposition: SkillRuntimeDisposition;
  evidence: string;
  hasSchedulerHint: boolean;
  tenantScoped: boolean;
};

const SUPPORT_OPS_SKILL_IDS = [
  "customer-support-assistant",
  "support-assistant",
  "self-healing-engine",
  "health-monitoring",
  "moderation-assistant",
  "escalation-assistant",
  "faq-assistant",
] as const;

/** Known non-registry guardians referenced in Core modules / marketplace UI copy. */
const NON_REGISTRY_GUARDIANS: Array<{
  skillId: string;
  displayName: string;
  evidence: string;
  disposition: SkillRuntimeDisposition;
}> = [
  {
    skillId: "quality-guardian",
    displayName: "Quality Guardian",
    evidence: "lib/core/quality-guardian.ts present; not in SKILL_REGISTRY — marketplace label may be orphaned.",
    disposition: "hide_from_marketplace",
  },
  {
    skillId: "performance-guardian",
    displayName: "Performance Guardian",
    evidence: "No dedicated SKILL_REGISTRY entry; treat marketplace card as static until Agent 2 audit.",
    disposition: "hide_from_marketplace",
  },
  {
    skillId: "image-guardian",
    displayName: "Image Guardian",
    evidence: "No SKILL_REGISTRY entry found; hide until proven runtime callers exist.",
    disposition: "hide_from_marketplace",
  },
];

function classifyRegistered(skill: SkillDefinition): SkillRuntimeInventoryRow {
  let disposition: SkillRuntimeDisposition = "keep_integrate";
  let evidence = `Registered status=${skill.status}; release=${skill.releaseStage}; moduleKey=${skill.moduleKey ?? "none"}.`;

  if (skill.status === "deprecated" || skill.status === "disabled") {
    disposition = "archive_candidate";
    evidence += " Deprecated/disabled — coordinate Agent 2 hide; no code delete without YES.";
  } else if (skill.status === "planned" || skill.status === "internal_only") {
    disposition = "hide_from_marketplace";
    evidence += " Not customer-marketplace ready.";
  } else if (skill.status === "beta" || skill.releaseStage === "unonight_pilot") {
    disposition = "keep_integrate";
    evidence += " Keep for ops; Agent 2 should collapse duplicate marketplace cards.";
  }

  return {
    skillId: skill.id,
    displayName: skill.name,
    registryStatus: skill.status,
    disposition,
    evidence,
    hasSchedulerHint: /monitor|health|healing|guardian/i.test(`${skill.id} ${skill.name}`),
    tenantScoped: skill.tenantScoped,
  };
}

export function buildSupportOpsSkillsRuntimeInventory(): SkillRuntimeInventoryRow[] {
  const rows: SkillRuntimeInventoryRow[] = [];

  for (const id of SUPPORT_OPS_SKILL_IDS) {
    const skill = getSkillById(id);
    if (!skill) {
      rows.push({
        skillId: id,
        displayName: id,
        registryStatus: "missing_from_registry",
        disposition: "hide_from_marketplace",
        evidence: "Expected in registry but missing — do not activate from marketplace UI.",
        hasSchedulerHint: false,
        tenantScoped: false,
      });
      continue;
    }
    rows.push(classifyRegistered(skill));
  }

  for (const orphan of NON_REGISTRY_GUARDIANS) {
    rows.push({
      skillId: orphan.skillId,
      displayName: orphan.displayName,
      registryStatus: "missing_from_registry",
      disposition: orphan.disposition,
      evidence: orphan.evidence,
      hasSchedulerHint: true,
      tenantScoped: false,
    });
  }

  return rows;
}

/** Duplicate name detection for marketplace cleanup (Agent 2). */
export function findDuplicateSkillDisplayNames(): Array<{ name: string; ids: string[] }> {
  const byName = new Map<string, string[]>();
  for (const skill of SKILL_REGISTRY) {
    const key = skill.name.trim().toLowerCase();
    const list = byName.get(key) ?? [];
    list.push(skill.id);
    byName.set(key, list);
  }
  return [...byName.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([name, ids]) => ({ name, ids }));
}
