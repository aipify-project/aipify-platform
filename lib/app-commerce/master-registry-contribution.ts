/**
 * Agent 1 Master Registry contributions — preview only.
 * Agent 2 owns merges into MASTER_ENGINE_DESCRIPTORS / MasterEngineId union.
 * Do not edit lib/core/master-registry types from this module.
 */

import {
  MASTER_REGISTRY_CONTRACT_VERSION,
  getMasterEngineDescriptor,
  previewMasterRegistryContribution,
  type MasterEngineDescriptor,
  type MasterRegistryContributionProposal,
  type MasterRegistryContributionResult,
} from "@/lib/core/master-registry";

/**
 * Proposed future engine IDs for Agent 1 commercial domain.
 * Blocked until Agent 2 expands MasterEngineId — reported via contractGap.
 */
export const AGENT1_PROPOSED_ENGINE_IDS = [
  "commercial.packages",
  "product.catalog",
  "sales_partner.commercial",
  "global.checkout",
] as const;

export type Agent1ProposedEngineId = (typeof AGENT1_PROPOSED_ENGINE_IDS)[number];

function enrichExisting(
  id: "billing.stripe" | "page.studio.sales_partner" | "commerce.cic" | "attribution.tracking",
  patch: Partial<Pick<MasterEngineDescriptor, "evidenceRefs" | "notes" | "sourcePaths" | "permittedActionsSummary">>,
): MasterEngineDescriptor {
  const base = getMasterEngineDescriptor(id);
  if (!base) {
    throw new Error(`Sealed registry missing ${id}`);
  }
  return {
    ...base,
    ...patch,
    evidenceRefs: [...base.evidenceRefs, ...(patch.evidenceRefs ?? [])],
    sourcePaths: patch.sourcePaths ?? base.sourcePaths,
  };
}

/**
 * Enrichment proposals against sealed IDs (preview merge only).
 * Plus contractGap for missing commercial engine IDs Agent 1 needs.
 */
export function buildAgent1MasterRegistryContributionProposal(): MasterRegistryContributionProposal {
  return {
    proposedByAgent: "A1",
    rationale:
      "Agent 1 commercial Core orchestration: attach verified evidence paths for Stripe billing, Sales Partner commercial product, CIC, and attribution without forking registries.",
    descriptors: [
      enrichExisting("billing.stripe", {
        evidenceRefs: [
          "lib/app-commerce/",
          "lib/unified-checkout/",
          "lib/app-commerce/master-registry-orchestration.ts",
          "docs/platform/AIPIFY_AGENT1_COMMERCIAL_FINAL_ACTIVATION_RESULT.text",
        ],
        notes:
          "Agent 1: paid checkout fail-closed; Stripe LIVE bind and Finance RLS require separate owner YES. M0 robots off.",
        permittedActionsSummary:
          "Aipify Stripe payment engine; read-only finance snapshot; Agent 1 entitlement activation prepared-only until checkout YES.",
      }),
      enrichExisting("page.studio.sales_partner", {
        sourcePaths: [
          "lib/sales-partner-commercial-product/",
          "components/app/sales-partner-commercial/",
          "components/marketing/public-platform/SalesPartnerLandingPage.tsx",
        ],
        evidenceRefs: [
          "lib/sales-partner-commercial-product/page-studio-sections.ts",
          "lib/unified-checkout/public-sales-partner-start-model.ts",
          "lib/sales-partner-commercial-product/seller-sales-products.ts",
        ],
        notes:
          "Agent 1: public SP packages use UnifiedCheckoutPanel; seller four-column list Core-driven; writers fail-closed.",
      }),
      enrichExisting("commerce.cic", {
        evidenceRefs: [
          "lib/commerce-integration-center/",
          "lib/app-commerce/master-registry-orchestration.ts",
        ],
        notes: "Agent 1 coordinates verified-payment handoff; no parallel merchant ledger.",
      }),
      enrichExisting("attribution.tracking", {
        evidenceRefs: [
          "lib/sales-partner-commercial-product/attribution-persistence.ts",
          "lib/app-commerce/master-registry-orchestration.ts",
        ],
      }),
    ],
    contractGap: {
      blocking: false,
      exactProposedChange:
        "Expand MasterEngineId (and MASTER_ENGINE_DESCRIPTORS) with Agent 1 commercial engines: " +
        "commercial.packages, product.catalog, sales_partner.commercial, global.checkout. " +
        "Dependencies should reference billing.stripe, commerce.cic, attribution.tracking, trust.action, master.structure. " +
        `Contract version remains ${MASTER_REGISTRY_CONTRACT_VERSION} until Agent 2 seals the type expansion.`,
    },
  };
}

export function previewAgent1MasterRegistryContribution(): MasterRegistryContributionResult {
  return previewMasterRegistryContribution(buildAgent1MasterRegistryContributionProposal());
}

/** Non-blocking report for Agent 2 queue — never mutates sealed registry. */
export function reportAgent1MasterRegistryContractGap(): {
  proposedByAgent: "A1";
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
  proposedEngineIds: readonly Agent1ProposedEngineId[];
  exactProposedChange: string;
  blocking: boolean;
} {
  const proposal = buildAgent1MasterRegistryContributionProposal();
  return {
    proposedByAgent: "A1",
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    proposedEngineIds: AGENT1_PROPOSED_ENGINE_IDS,
    exactProposedChange: proposal.contractGap!.exactProposedChange,
    blocking: proposal.contractGap!.blocking,
  };
}
