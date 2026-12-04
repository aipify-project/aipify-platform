import type { PlatformKompisScope } from "@/lib/platform-kompis/scope";
import { filterKompisKnowledgeVideosForScope } from "./eligibility";
import type { KompisKnowledgeVideo } from "./types";

export type KompisKnowledgeVideoRecommendation = {
  videoId: string;
  title: string;
  durationSeconds: number | null;
  thumbnailUrl: string | null;
  canonicalOpen: {
    kind: "youtube" | "signed_playback";
    youtubeVideoId?: string;
    /** Playback requires a separate authorized signed-URL mint — never a public bucket. */
    requiresSignedUrl: boolean;
  };
};

/**
 * Kompis may recommend only published, scope-eligible videos.
 * Metadata + approved captions may feed knowledge; raw video bytes are not model input.
 */
export function buildKompisKnowledgeVideoRecommendations(
  videos: readonly KompisKnowledgeVideo[],
  scope: PlatformKompisScope,
  extras?: {
    allowedProductRefs?: readonly string[];
    allowedPanelRefs?: readonly string[];
    limit?: number;
  },
): KompisKnowledgeVideoRecommendation[] {
  const limit = extras?.limit ?? 5;
  return filterKompisKnowledgeVideosForScope(videos, scope, extras)
    .slice(0, Math.max(0, limit))
    .map((video) => ({
      videoId: video.id,
      title: video.title,
      durationSeconds: video.durationSeconds,
      thumbnailUrl: video.thumbnailUrl,
      canonicalOpen:
        video.source === "youtube_id" && video.youtubeVideoId
          ? {
              kind: "youtube" as const,
              youtubeVideoId: video.youtubeVideoId,
              requiresSignedUrl: false,
            }
          : {
              kind: "signed_playback" as const,
              requiresSignedUrl: true,
            },
    }));
}
