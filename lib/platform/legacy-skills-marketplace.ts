/**
 * Legacy Skills Marketplace clutter control (Agent 2 V19).
 * Hides marketplace nav while preserving routes, registry, and RPCs.
 * No deletion of skills, tables, or runtime — owner YES required for that.
 */

import { SKILL_REGISTRY } from "@/lib/core/skills/registry";
import type { SkillDefinition } from "@/lib/core/skills/types";

/** Reversible: set true only with explicit owner YES to restore marketplace nav. */
export const LEGACY_SKILLS_MARKETPLACE_NAV_VISIBLE = false as const;

/** Platform nav ids that open the legacy marketplace UI. */
export const LEGACY_SKILLS_MARKETPLACE_NAV_IDS = [
  "marketplace",
  "skills",
  "companionMarketplace",
  "skillGovernancePipeline",
] as const;

export type LegacySkillsMarketplaceNavId =
  (typeof LEGACY_SKILLS_MARKETPLACE_NAV_IDS)[number];

export function isLegacySkillsMarketplaceNavId(id: string): boolean {
  return (LEGACY_SKILLS_MARKETPLACE_NAV_IDS as readonly string[]).includes(id);
}

export function shouldShowLegacySkillsMarketplaceNav(): boolean {
  return LEGACY_SKILLS_MARKETPLACE_NAV_VISIBLE === true;
}

export type LegacySkillInventoryRow = {
  id: string;
  name: string;
  category: string;
  status: string;
  core: boolean;
  actionCapable: boolean;
  recommendation:
    | "keep"
    | "consolidate"
    | "hide"
    | "archive"
    | "deletion_candidate"
    | "unknown";
  notes: string;
};

function recommend(skill: SkillDefinition): LegacySkillInventoryRow["recommendation"] {
  if (skill.category === "future" || skill.status === "planned") return "archive";
  if (skill.status === "disabled" || skill.status === "deprecated") return "hide";
  if (skill.core && skill.status === "active") return "keep";
  if (skill.status === "active") return "consolidate";
  return "unknown";
}

function notesFor(skill: SkillDefinition): string {
  if (skill.category === "future") {
    return "Planned companion/specialist card — not a current APP product surface.";
  }
  if (skill.id === "companion" && skill.status === "disabled") {
    return "Registry companion entry disabled; Companion runtime uses separate foundation.";
  }
  if (skill.core) {
    return "Core operational capability — retain; map admin oversight to Product/System/Approvals as appropriate.";
  }
  return "Modular skill registration — verify live consumers before any deletion YES.";
}

/** Compact inventory from the authoritative code registry (58 entries as of V19). */
export function buildLegacySkillRegistryInventory(): LegacySkillInventoryRow[] {
  return SKILL_REGISTRY.map((skill) => ({
    id: skill.id,
    name: skill.name,
    category: skill.category,
    status: skill.status,
    core: Boolean(skill.core),
    actionCapable: Boolean(skill.actionCapable),
    recommendation: recommend(skill),
    notes: notesFor(skill),
  }));
}

export const LEGACY_SKILLS_MARKETPLACE_CANONICAL_LINKS = {
  productCenter: "/platform/product/management",
  approvals: "/platform/actions",
  systemStatus: "/platform/system",
  knowledge: "/platform/knowledge/evolution-center",
  support: "/platform/support",
  /** Direct route preserved (not linked from primary nav while hidden). */
  legacyMarketplaceDirect: "/platform/skills",
} as const;
