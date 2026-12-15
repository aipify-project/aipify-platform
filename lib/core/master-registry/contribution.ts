/**
 * Domain contribution convention — other agents add descriptors via this API proposal,
 * never by editing shared contract types independently.
 *
 * M0 ships the sealed core list. Domain packs may propose contributions that Agent 2
 * merges after validation. Contribution proposals are typed objects, not free edits.
 */

import type { MasterEngineDescriptor, MasterEngineId } from "./types";
import { validateMasterRegistry } from "./validate";
import { MASTER_ENGINE_DESCRIPTORS } from "./descriptors";

export type MasterRegistryContributionProposal = {
  proposedByAgent: "A1" | "A2" | "A3" | "A4" | "A5" | string;
  rationale: string;
  /** New or replacement descriptors — must not introduce cycles or Level 4 autonomous. */
  descriptors: readonly MasterEngineDescriptor[];
  /** Explicit contract gap report for Agent 2 when shared types are insufficient. */
  contractGap?: {
    exactProposedChange: string;
    blocking: boolean;
  };
};

export type MasterRegistryContributionResult =
  | {
      ok: true;
      mergedCount: number;
      /** Hypothetical merge validation only — does not mutate the sealed registry. */
      previewIds: MasterEngineId[];
    }
  | {
      ok: false;
      issues: ReturnType<typeof validateMasterRegistry>["issues"];
      message: string;
    };

/**
 * Preview-merge contribution against sealed registry. Does not write to MASTER_ENGINE_DESCRIPTORS.
 * Agent 2 owns actual merges in a follow-up package.
 */
export function previewMasterRegistryContribution(
  proposal: MasterRegistryContributionProposal,
): MasterRegistryContributionResult {
  const byId = new Map<string, MasterEngineDescriptor>();
  for (const d of MASTER_ENGINE_DESCRIPTORS) byId.set(d.id, d);
  for (const d of proposal.descriptors) byId.set(d.id, d);

  const merged = [...byId.values()];
  const validation = validateMasterRegistry(merged);
  if (!validation.ok) {
    return {
      ok: false,
      issues: validation.issues,
      message: "Contribution failed registry validation — report to Agent 2; do not edit shared types.",
    };
  }
  return {
    ok: true,
    mergedCount: proposal.descriptors.length,
    previewIds: proposal.descriptors.map((d) => d.id),
  };
}
