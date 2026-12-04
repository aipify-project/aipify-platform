/**
 * Knowledge Evolution learning policy for Platform Kompis.
 * Improvements require human approval — never auto-publish unverified knowledge.
 */

export const KOMPIS_KNOWLEDGE_LEARNING_POLICY = {
  autoPublishUnverifiedKnowledge: false,
  autoTrainOnCustomerConversations: false,
  autoGrantAllAudiences: false,
  rawConversationReuseForbidden: true,
  secretsInLearningForbidden: true,
  crossTenantKnowledgeForbidden: true,
  suggestionStatusesRequiringHuman: [
    "draft",
    "pending_review",
    "in_review",
  ] as const,
  publishRequires: [
    "human_approval",
    "non_empty_audiences",
    "verified_source_or_explicit_gap_resolution",
  ] as const,
  allowedSuggestionKinds: [
    "faq_improvement",
    "documentation_change",
    "product_improvement",
    "relevant_video",
  ] as const,
  feedbackSignals: [
    "thumbs_up",
    "thumbs_down",
    "optional_reason",
    "knowledge_gap",
    "wrong_source",
    "tool_error",
    "abandon",
    "unknown_outcome",
  ] as const,
} as const;

export function mayAutoPublishKnowledgeImprovement(): false {
  return KOMPIS_KNOWLEDGE_LEARNING_POLICY.autoPublishUnverifiedKnowledge;
}

export function assertHumanApprovalRequiredForPublish(status: string): boolean {
  return (
    status === "approved" ||
    status === "published" ||
    !KOMPIS_KNOWLEDGE_LEARNING_POLICY.suggestionStatusesRequiringHuman.includes(
      status as (typeof KOMPIS_KNOWLEDGE_LEARNING_POLICY.suggestionStatusesRequiringHuman)[number],
    )
  );
}
