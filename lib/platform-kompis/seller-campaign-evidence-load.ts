import "server-only";

import { loadOwnCampaignStats, type CampaignStatsClient } from "@/lib/certified-sales-partner/campaign-stats";
import { resolveCspPartnerScope } from "@/lib/certified-sales-partner/partner-scoped-read";
import { requireApprovedCspOperationalSessionAccess } from "@/lib/certified-sales-partner/seller-operational-access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import type { LiveEvidencePack } from "./authorized-live-evidence";
import {
  buildSellerCampaignDraft,
  isSellerCampaignQuery,
  packSellerCampaignEvidence,
} from "./seller-campaign-evidence";

export async function loadSellerCampaignEvidence(
  locale: string,
  message: string,
): Promise<LiveEvidencePack | null> {
  if (!isSellerCampaignQuery(message)) return null;

  const gate = await requireApprovedCspOperationalSessionAccess();
  if (!gate.ok) {
    const built = buildSellerCampaignDraft({
      locale,
      message,
      stats: null,
      unavailableReason: "unauthorized",
    });
    return packSellerCampaignEvidence({ ...built, locale, naturalDraft: built.draft });
  }

  const scope = await resolveCspPartnerScope(gate.access.userId);
  if (!scope.ok) {
    const built = buildSellerCampaignDraft({
      locale,
      message,
      stats: null,
      unavailableReason: scope.reason,
    });
    return packSellerCampaignEvidence({ ...built, locale, naturalDraft: built.draft });
  }

  const stats = await loadOwnCampaignStats(
    createServiceRoleClient() as unknown as CampaignStatsClient,
    scope.partnerId,
  );
  const built = buildSellerCampaignDraft({
    locale,
    message,
    stats,
    unavailableReason: stats ? null : "campaign_stats_unavailable",
  });
  return packSellerCampaignEvidence({ ...built, locale, naturalDraft: built.draft });
}
