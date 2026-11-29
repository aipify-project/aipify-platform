/**
 * Public embed delivery for marketing banners — fail-closed until a separate YES
 * ships stable public URLs (never private Storage signed URLs as permanent img src).
 */

/** Hard fail-closed — no public bucket/policy/grants without owner YES. */
export const MARKETING_MATERIALS_PUBLIC_EMBED_ACTIVATED = false;

export type MarketingMaterialsPublicEmbedStatus = {
  activated: boolean;
  reason:
    | "public_embed_not_approved"
    | "public_embed_ready"
    | "asset_not_embed_approved"
    | "asset_withdrawn";
  /** Candidate path for future YES — documentation only until approved. */
  candidateNote: string;
};

export function resolveMarketingMaterialsPublicEmbedStatus(): MarketingMaterialsPublicEmbedStatus {
  if (!MARKETING_MATERIALS_PUBLIC_EMBED_ACTIVATED) {
    return {
      activated: false,
      reason: "public_embed_not_approved",
      candidateNote:
        "docs/platform/AIPIFY_MARKETING_MATERIALS_PUBLIC_EMBED_YES_PACK_V7.md — stable public embed URL for published+embed-approved assets only; revoke on withdraw; rate limit; no private signed TTL as img src.",
    };
  }
  return {
    activated: true,
    reason: "public_embed_ready",
    candidateNote: "",
  };
}

export function isMarketingMaterialsPublicEmbedActivated(): boolean {
  return resolveMarketingMaterialsPublicEmbedStatus().activated;
}
