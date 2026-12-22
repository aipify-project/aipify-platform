import assert from "node:assert/strict";
import { campaignConversion, type CampaignOverviewStats } from "@/lib/certified-sales-partner/campaign-stats";
import { buildSellerCampaignDraft, isSellerCampaignQuery } from "./seller-campaign-evidence";

function stats(partial: Partial<CampaignOverviewStats> = {}): CampaignOverviewStats {
  return {
    clickDefinition: "csp_attribution_events.click",
    clicks: 4,
    registrations: 1,
    paidSales: 1,
    registeredSales: 1,
    earnedCommissionByCurrency: { NOK: 100 },
    registrationConversion: campaignConversion(1, 4),
    paidConversion: campaignConversion(1, 4),
    links: [
      {
        linkId: "link-a",
        code: "abc",
        channel: "linkedin",
        productKey: "kompis_web",
        active: true,
        clicks: 4,
        registrations: 1,
        paidSales: 1,
      },
    ],
    ...partial,
  };
}

assert.equal(isSellerCampaignQuery("Hvilken kampanje har gitt meg flest salg?"), true);
assert.equal(isSellerCampaignQuery("Kan du hjelpe meg med et innlegg til LinkedIn?"), true);
assert.equal(isSellerCampaignQuery("Hvordan kan jeg forbedre kampanjen min?"), true);
assert.equal(isSellerCampaignQuery("What is the weather?"), false);

const unavailable = buildSellerCampaignDraft({
  locale: "no",
  message: "Hvilken kampanje har gitt meg flest salg?",
  stats: null,
  unavailableReason: "campaign_stats_unavailable",
});
assert.match(unavailable.draft, /finner ikke opp/i);
assert.doesNotMatch(unavailable.draft, /\b0\b/);
assert.match(unavailable.facts.join("\n"), /unavailable/);

const top = buildSellerCampaignDraft({
  locale: "no",
  message: "Hvilken kampanje har gitt meg flest salg?",
  stats: stats(),
});
assert.match(top.draft, /kompis_web/);
assert.match(top.draft, /linkedin/);
assert.match(top.draft, /usikkert/);
assert.match(top.draft, /Kampanjenavn lagres ikke/);
assert.doesNotMatch(top.draft, /garantert/i);

const spanish = buildSellerCampaignDraft({
  locale: "es",
  message: "¿Qué campaña me ha dado más ventas?",
  stats: stats(),
});
assert.match(spanish.draft, /nombres de campaña/i);
assert.doesNotMatch(spanish.draft, /unique visitors|personas únicas/i);

const linkedin = buildSellerCampaignDraft({
  locale: "en",
  message: "Can you help me with a LinkedIn post?",
  stats: stats(),
});
assert.match(linkedin.draft, /will not publish/i);
assert.doesNotMatch(linkedin.draft, /posted|published your/i);

console.log("seller-campaign-evidence.test.ts: ok");
