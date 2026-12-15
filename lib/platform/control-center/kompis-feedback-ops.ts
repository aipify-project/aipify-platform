/**
 * Kompis feedback aggregate ops for Control Center (Agent 3).
 * Consumes Agent 2 feedback / Knowledge Evolution contracts — aggregates only.
 */

export const KOMPIS_FEEDBACK_OPS_VERSION = "1.0.0" as const;

export type KompisFeedbackAggregate = {
  openNeedsReview: number | null;
  helpfulVerified: false;
  notHelpfulVerified: false;
  knowledgeGapsKnown: number | null;
  countsVerified: false;
  crossTenantRawForbidden: true;
  sourceContract: "get_website_kompis_answer_feedback_overview";
  knowledgeEvolutionRoute: "/platform/knowledge/evolution-center";
  remediation: readonly string[];
};

export type KompisFeedbackOpsBundle = {
  version: typeof KOMPIS_FEEDBACK_OPS_VERSION;
  generatedAtIso: string;
  aggregate: KompisFeedbackAggregate;
  /** When authorized overview payload is unavailable. */
  observation: "unverified" | "partial";
};

/**
 * Build aggregate ops view. Pass verified counts only when overview RPC already returned them.
 * Never invents open/gap counts.
 */
export function buildKompisFeedbackOpsBundle(input?: {
  openNeedsReview?: number | null;
  knowledgeGapsKnown?: number | null;
  overviewAvailable?: boolean;
}): KompisFeedbackOpsBundle {
  const overviewAvailable = input?.overviewAvailable === true;
  return {
    version: KOMPIS_FEEDBACK_OPS_VERSION,
    generatedAtIso: new Date().toISOString(),
    aggregate: {
      openNeedsReview: overviewAvailable ? (input?.openNeedsReview ?? null) : null,
      helpfulVerified: false,
      notHelpfulVerified: false,
      knowledgeGapsKnown: overviewAvailable ? (input?.knowledgeGapsKnown ?? null) : null,
      countsVerified: false,
      crossTenantRawForbidden: true,
      sourceContract: "get_website_kompis_answer_feedback_overview",
      knowledgeEvolutionRoute: "/platform/knowledge/evolution-center",
      remediation: [
        "Open Knowledge Evolution Center for gap review",
        "Do not expose cross-tenant raw feedback in Control Center",
        "Escalate retrieval_unresolved gaps to Agent 5 knowledge owners",
      ],
    },
    observation: overviewAvailable ? "partial" : "unverified",
  };
}
