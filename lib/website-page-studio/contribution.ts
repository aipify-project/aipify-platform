/**
 * Agent 4 contribution preview for PKG-M0 — does not edit sealed shared types.
 */

import {
  getMasterEngineDescriptor,
  previewMasterRegistryContribution,
  type MasterRegistryContributionProposal,
  type MasterRegistryContributionResult,
} from "@/lib/core/master-registry";
import { WEBSITE_PAGE_STUDIO_SCHEMA_VERSION } from "./types";

export function buildWebsitePageStudioContributionProposal(): MasterRegistryContributionProposal {
  const pageStudio = getMasterEngineDescriptor("page.studio.sales_partner");
  const websiteCms = getMasterEngineDescriptor("website.cms");

  if (!pageStudio || !websiteCms) {
    return {
      proposedByAgent: "A4",
      rationale: "Missing page.studio.sales_partner or website.cms in sealed registry.",
      descriptors: [],
      contractGap: {
        exactProposedChange:
          "Keep page.studio.sales_partner and website.cms in MASTER_REPORT_ENGINE_IDS; allow A4 to extend evidence for OF V2 Page Studio generalization.",
        blocking: true,
      },
    };
  }

  return {
    proposedByAgent: "A4",
    rationale:
      "Operational Foundation V2 — generalize Page Studio building blocks for website/landing/product/booking/recruitment using existing CMS contracts. Live publication remains disarmed.",
    descriptors: [
      {
        ...pageStudio,
        version: "1.1.0",
        title: "Website Page Studio",
        sourcePaths: [
          ...pageStudio.sourcePaths,
          "lib/website-page-studio/",
        ],
        permittedActionsSummary:
          "Draft/preview/approval/publish-proof/rollback fixtures; recruitment white-label preserved; live publish disarmed until YES.",
        evidenceRefs: [
          ...pageStudio.evidenceRefs,
          "lib/website-page-studio/index.ts",
          "docs/architecture/AIPIFY_AGENT_4_OPERATIONAL_FOUNDATION_V2_RESULT.text",
        ],
        notes: `Schema ${WEBSITE_PAGE_STUDIO_SCHEMA_VERSION}. F1 fixture contract/sandbox only.`,
      },
      {
        ...websiteCms,
        version: websiteCms.version,
        evidenceRefs: [
          ...websiteCms.evidenceRefs,
          "lib/website-page-studio/lifecycle.ts",
        ],
        notes:
          "A4 consumes CMS publish/preview/rollback contracts; no parallel CMS.",
      },
    ],
  };
}

export function previewWebsitePageStudioContribution(): MasterRegistryContributionResult {
  return previewMasterRegistryContribution(
    buildWebsitePageStudioContributionProposal(),
  );
}
