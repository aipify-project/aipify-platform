import { audiencesAllowRetrieval } from "@/lib/platform-kompis/audiences";
import type { PlatformKompisScope } from "@/lib/platform-kompis/scope";
import type { KompisKnowledgeVideo } from "./types";

export type KompisKnowledgeVideoDenial =
  | "not_published"
  | "archived"
  | "empty_audiences"
  | "audience_mismatch"
  | "program_scope_mismatch"
  | "product_ref_mismatch"
  | "panel_ref_mismatch"
  | "public_not_approved";

/**
 * Authoritative pre-display filter for knowledge videos.
 * Merchant sales partner never receives Aipify internal sales archive unless
 * audiences explicitly include merchant_sales_partner AND program_scope matches.
 */
export function evaluateKompisKnowledgeVideoEligibility(
  video: KompisKnowledgeVideo,
  scope: PlatformKompisScope,
  extras?: {
    allowedProductRefs?: readonly string[];
    allowedPanelRefs?: readonly string[];
  },
): { allowed: true } | { allowed: false; reason: KompisKnowledgeVideoDenial } {
  if (video.status === "archived" || video.status === "rejected" || video.status === "draft") {
    return { allowed: false, reason: video.status === "archived" ? "archived" : "not_published" };
  }
  if (video.status === "preview") {
    return { allowed: false, reason: "not_published" };
  }
  if (video.status === "published_public") {
    if (!video.publicPublishApproved) {
      return { allowed: false, reason: "public_not_approved" };
    }
  } else if (video.status !== "published_internal") {
    return { allowed: false, reason: "not_published" };
  }

  if (video.audiences.length === 0) {
    return { allowed: false, reason: "empty_audiences" };
  }
  if (!audiencesAllowRetrieval([...video.audiences], scope.audiences)) {
    return { allowed: false, reason: "audience_mismatch" };
  }
  if (video.programScope) {
    if (!scope.programScopeId || scope.programScopeId !== video.programScope) {
      return { allowed: false, reason: "program_scope_mismatch" };
    }
  }
  if (video.productRefs.length > 0) {
    const allowed = extras?.allowedProductRefs ?? [];
    if (allowed.length === 0 || !video.productRefs.some((ref) => allowed.includes(ref))) {
      return { allowed: false, reason: "product_ref_mismatch" };
    }
  }
  if (video.panelRefs.length > 0) {
    const allowed = extras?.allowedPanelRefs ?? [];
    if (allowed.length === 0 || !video.panelRefs.some((ref) => allowed.includes(ref))) {
      return { allowed: false, reason: "panel_ref_mismatch" };
    }
  }
  return { allowed: true };
}

export function filterKompisKnowledgeVideosForScope(
  videos: readonly KompisKnowledgeVideo[],
  scope: PlatformKompisScope,
  extras?: {
    allowedProductRefs?: readonly string[];
    allowedPanelRefs?: readonly string[];
  },
): KompisKnowledgeVideo[] {
  return videos.filter((video) => evaluateKompisKnowledgeVideoEligibility(video, scope, extras).allowed);
}
