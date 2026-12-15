/**
 * Agent 5 contribution proposals for Agent 2 merge later.
 * previewMasterRegistryContribution only — never mutates sealed descriptors.
 */

import {
  previewMasterRegistryContribution,
  type MasterRegistryContributionProposal,
  type MasterRegistryContributionResult,
} from "@/lib/core/master-registry";

/**
 * Academy certifications are LIVE in Sales Partner / APP but not yet a MasterEngineId.
 * Report the exact type gap; continue PCC inventory without blocking.
 */
export const A5_ACADEMY_CONTRACT_GAP_PROPOSAL: MasterRegistryContributionProposal = {
  proposedByAgent: "A5",
  rationale:
    "Sales Partner Academy (Web / Bedrift / Voice) exam and certificate engine is production-scoped under partners + APP but absent from MasterEngineId union. Register as MODULE for Platform Control Center inventory completeness.",
  descriptors: [],
  contractGap: {
    exactProposedChange:
      "Extend MasterEngineId with \"academy.certifications\". Add MODULE descriptor: ownerLayer partners|app, sourcePaths [\"lib/sales-partner-academy/\", \"app/app/sales-partner/academy/\", \"app/partners/\"], dependencies [\"skills.skillos\", \"billing.stripe\", \"trust.action\"], capabilities [\"none\"], maxAutonomousRiskLevel 0, catalogReadiness \"enabled\", runtimeEvidence \"partial\" (Web LIVE; Bedrift/Sales Partner gated; Voice unpublished), healthClassDefault \"unknown\", costClass \"low\". Do not claim healthy until runtimeEvidence verified.",
    blocking: false,
  },
};

/** Non-mutating preview for CI / handoff evidence. */
export function previewA5MasterRegistryContributions(): MasterRegistryContributionResult {
  return previewMasterRegistryContribution(A5_ACADEMY_CONTRACT_GAP_PROPOSAL);
}
