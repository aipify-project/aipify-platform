import type { PlatformKompisScope } from "@/lib/platform-kompis/scope";
import { isKompisKnowledgeVideoPersistenceEnabled } from "./persistence";
import {
  buildKompisKnowledgeVideoRecommendations,
  type KompisKnowledgeVideoRecommendation,
} from "./recommendation";
import type { KompisKnowledgeVideo } from "./types";

/**
 * Attach eligible published videos to Platform Kompis answers.
 * Does not alter commercial Core/Web/Bedrift retrieval corpora.
 * Fail-closed when persistence is off or videos are empty/unpublished.
 */
export function attachKompisKnowledgeVideosToAsk(input: {
  scope: PlatformKompisScope;
  videos: readonly KompisKnowledgeVideo[];
  allowedProductRefs?: readonly string[];
  allowedPanelRefs?: readonly string[];
  limit?: number;
}): KompisKnowledgeVideoRecommendation[] {
  if (!isKompisKnowledgeVideoPersistenceEnabled()) return [];
  return buildKompisKnowledgeVideoRecommendations(input.videos, input.scope, {
    allowedProductRefs: input.allowedProductRefs,
    allowedPanelRefs: input.allowedPanelRefs,
    limit: input.limit ?? 3,
  });
}
