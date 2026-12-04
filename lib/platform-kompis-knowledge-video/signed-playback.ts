import {
  isKompisKnowledgeVideoPath,
  KOMPIS_KNOWLEDGE_VIDEO_SIGNED_URL_TTL_SECONDS,
  KOMPIS_KNOWLEDGE_VIDEO_STORAGE_BUCKET,
} from "./storage-contract";
import { isKompisKnowledgeVideoPersistenceEnabled } from "./persistence";
import type { KompisKnowledgeVideo } from "./types";
import { evaluateKompisKnowledgeVideoEligibility } from "./eligibility";
import type { PlatformKompisScope } from "@/lib/platform-kompis/scope";

export type SignedPlaybackResult =
  | {
      ok: true;
      path: string;
      expiresIn: number;
      bucket: typeof KOMPIS_KNOWLEDGE_VIDEO_STORAGE_BUCKET;
      /** Minting happens after authz — never return a public bucket URL. */
      requiresServiceRoleMint: true;
    }
  | {
      ok: false;
      reason:
        | "persistence_required"
        | "not_eligible"
        | "not_upload"
        | "path_invalid"
        | "unauthorized";
    };

/**
 * Authorize short-lived private playback. Actual createSignedUrl requires
 * storage YES + service role after eligibility passes.
 */
export function authorizeKompisKnowledgeVideoSignedPlayback(input: {
  video: KompisKnowledgeVideo;
  scope: PlatformKompisScope;
  allowedProductRefs?: readonly string[];
  allowedPanelRefs?: readonly string[];
}): SignedPlaybackResult {
  if (!isKompisKnowledgeVideoPersistenceEnabled()) {
    return { ok: false, reason: "persistence_required" };
  }
  const eligibility = evaluateKompisKnowledgeVideoEligibility(input.video, input.scope, {
    allowedProductRefs: input.allowedProductRefs,
    allowedPanelRefs: input.allowedPanelRefs,
  });
  if (!eligibility.allowed) {
    return { ok: false, reason: "not_eligible" };
  }
  if (input.video.source !== "upload_mp4" || !input.video.storagePath) {
    return { ok: false, reason: "not_upload" };
  }
  if (!isKompisKnowledgeVideoPath(input.video.storagePath)) {
    return { ok: false, reason: "path_invalid" };
  }
  return {
    ok: true,
    path: input.video.storagePath,
    expiresIn: KOMPIS_KNOWLEDGE_VIDEO_SIGNED_URL_TTL_SECONDS,
    bucket: KOMPIS_KNOWLEDGE_VIDEO_STORAGE_BUCKET,
    requiresServiceRoleMint: true,
  };
}
