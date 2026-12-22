import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildAcademyStartEvidence,
  buildAipifyOverviewEvidence,
  buildAppDeniedLifetimeLicenseCustomersEvidence,
  buildAppDeniedPlatformSellerCountsEvidence,
  buildExtraDomainPricingEvidence,
  buildKompisWebPlanDiffEvidence,
  buildSellerPayoutTimingDraft,
  buildWebVsBedriftEvidence,
  isAcademyStartQuery,
  isAipifyOverviewQuery,
  isEcommerceHelpQuery,
  isExtraDomainPricingQuery,
  isKompisWebPlanDiffQuery,
  isLifetimeLicenseCustomersQuery,
  isPlatformCommercialCatalogQuery,
  isPlatformSellerCountsQuery,
  isSellerCommissionCalcQuery,
  isSellerEligibleProductsQuery,
  isSellerPayoutTimingQuery,
  isWebVsBedriftQuery,
  preferAuthorizedLiveDraft,
  preferSellerAuthorizedDraft,
} from "./authorized-live-evidence";

assert.equal(
  isPlatformSellerCountsQuery(
    "Hvor mange aktive selgere har vi, og hvor mange venter på godkjenning?",
  ),
  true,
);
assert.equal(
  isKompisWebPlanDiffQuery("Hva er prisforskjellen mellom Kompis Web Standard og Pro?"),
  true,
);
assert.equal(
  isLifetimeLicenseCustomersQuery("Hvor finner jeg kundene som har livstidslisens?"),
  true,
);
assert.equal(
  isExtraDomainPricingQuery("Hva vil det koste meg å legge til tre ekstra domener?"),
  true,
);
assert.equal(
  isWebVsBedriftQuery("Hva er forskjellen mellom Kompis Web og Kompis Bedrift?"),
  true,
);
assert.equal(
  isWebVsBedriftQuery("Hva er forskjellen mellom Kompis i Aipify og Kompis Web?"),
  true,
);
assert.equal(
  isEcommerceHelpQuery("Jeg driver en nettbutikk. Hvordan kan Aipify hjelpe meg?"),
  true,
);
assert.equal(
  isSellerCommissionCalcQuery(
    "Hvor mye tjener jeg dersom jeg selger fem årsabonnement på Kompis Web Pro?",
  ),
  true,
);
assert.equal(isSellerCommissionCalcQuery("Hva er provisjonen for 5 årlige Web Pro-salg?"), true);
assert.equal(isSellerPayoutTimingQuery("Når utbetales selgerprovisjon?"), true);
assert.equal(isSellerPayoutTimingQuery("Når får jeg utbetalt provisjonen?"), true);
assert.match(buildSellerPayoutTimingDraft("no"), /andre reelle betalte periode/);
assert.match(buildSellerPayoutTimingDraft("no"), /ventende, opptjent eller oppgjort/);
assert.doesNotMatch(buildSellerPayoutTimingDraft("no"), /pending\/earned\/settled|ledger-status/);
assert.match(buildSellerPayoutTimingDraft("en"), /second real paid period/);
assert.equal(
  preferSellerAuthorizedDraft("Jeg sjekker selgerportalen for utbetaling.", {
    sourceId: "seller-partner-overview",
    naturalDraft: buildSellerPayoutTimingDraft("no"),
  }),
  true,
);
assert.equal(
  preferSellerAuthorizedDraft(buildSellerPayoutTimingDraft("no"), {
    sourceId: "seller-partner-overview",
    naturalDraft: buildSellerPayoutTimingDraft("no"),
  }),
  false,
);
assert.equal(
  preferSellerAuthorizedDraft("Du kan selge Kompis Web og Kompis Bedrift.", {
    sourceId: "seller-partner-overview",
    naturalDraft:
      "Denne kontoen har ikke en autorisert selgerkatalog akkurat nå. Salgsrettigheter følger godkjenning og sertifisering. Jeg finner ikke opp hvilke produkter du kan selge.",
  }),
  true,
);
assert.equal(isSellerEligibleProductsQuery("Hvilke produkter kan jeg bruke?"), false);
assert.equal(isSellerEligibleProductsQuery("Hvilke produkter kan jeg selge når jeg er sertifisert?"), true);
assert.equal(isSellerEligibleProductsQuery("Hvilke produkter kan jeg tjene provisjon på?"), true);
assert.equal(
  isPlatformCommercialCatalogQuery(
    "Hvilke produkter har konfigurert provisjonssats i Core?",
  ),
  true,
);
assert.equal(
  isPlatformCommercialCatalogQuery("Where are seller commission rates configured?"),
  true,
);
assert.equal(isPlatformCommercialCatalogQuery("What is the weather?"), false);

const diff = buildKompisWebPlanDiffEvidence("no");
assert.match(diff.naturalDraft ?? "", /600/);
assert.match(diff.naturalDraft ?? "", /6[\s]?000|6000/);
assert.ok(diff.facts.some((f) => f.includes("monthly_price_difference: 600")));
assert.ok(diff.facts.some((f) => f.includes("annual_price_difference: 6000")));

const domains = buildExtraDomainPricingEvidence("no");
assert.match(domains.naturalDraft ?? "", /40/);
assert.ok(domains.productCards.some((c) => c.id === "kompis_web_extra_domain"));

const compare = buildWebVsBedriftEvidence("no");
assert.match(compare.naturalDraft ?? "", /besøkende|Web/i);
assert.match(compare.naturalDraft ?? "", /Bedrift|ansatte/i);
assert.match(compare.naturalDraft ?? "", /Kompis i Aipify/);
assert.match(compare.naturalDraft ?? "", /Kompis i Plattform/);

const askSource = readFileSync(join(process.cwd(), "lib/platform-kompis/ask.ts"), "utf8");
assert.match(askSource, /input\.scope\.workspace === "app"[\s\S]{0,180}isWebVsBedriftQuery/);
assert.match(askSource, /input\.scope\.workspace === "app"[\s\S]{0,180}isEcommerceHelpQuery/);
assert.match(askSource, /liveEvidencePack\?\.naturalDraft/);
assert.match(askSource, /liveEvidencePack\?\.sourceId !== "seller-partner-overview"/);
assert.match(askSource, /uniqueSourcesById/);
assert.match(askSource, /buildAppDeniedPlatformSellerCountsEvidence/);
assert.match(askSource, /buildAppDeniedLifetimeLicenseCustomersEvidence/);
assert.match(askSource, /isAcademyStartQuery/);
assert.match(askSource, /isAipifyOverviewQuery/);
assert.match(askSource, /preferAuthorizedLiveDraft/);
assert.match(askSource, /authorizedCatalogToLivePack/);
assert.match(askSource, /add-team-members/);
assert.match(askSource, /aipify-overview/);

const deniedCounts = buildAppDeniedPlatformSellerCountsEvidence("no", "app");
assert.match(deniedCounts.naturalDraft ?? "", /kan ikke oppgi antall aktive selgere/);
assert.doesNotMatch(deniedCounts.naturalDraft ?? "", /\b\d+\s+aktive selgere/);
assert.equal(deniedCounts.actionKeys.includes("teamMembers"), false);
assert.equal(deniedCounts.sourceId, "denied-platform-seller-counts");

const deniedLifetime = buildAppDeniedLifetimeLicenseCustomersEvidence("no", "app");
assert.match(deniedLifetime.naturalDraft ?? "", /kan ikke slå opp kunder med livstidslisens/);
assert.doesNotMatch(deniedLifetime.naturalDraft ?? "", /find-api-key|api-nøkkel/);
assert.ok(deniedLifetime.actionKeys.includes("license"));

assert.equal(
  isAcademyStartQuery("Hva er Aipify Academy, og hvordan starter jeg opplæringen?"),
  true,
);
assert.equal(
  isAcademyStartQuery("Hvordan starter jeg Academy som sertifisert selger?"),
  false,
);
const academy = buildAcademyStartEvidence("no", "app");
assert.match(academy.naturalDraft ?? "", /Aipify Academy/);
assert.doesNotMatch(academy.naturalDraft ?? "", /Command Center|Business Operating System|Companion/);
assert.ok(academy.actionKeys.includes("academyEngine"));
assert.equal(
  preferAuthorizedLiveDraft("Åpne Command Center for Academy.", {
    sourceId: "academy-start",
    naturalDraft: academy.naturalDraft,
  }),
  true,
);
assert.equal(
  preferAuthorizedLiveDraft("Gå til Kompis Bedrift team for selgerantall.", {
    sourceId: "denied-platform-seller-counts",
    naturalDraft: deniedCounts.naturalDraft,
  }),
  true,
);

assert.equal(
  isAipifyOverviewQuery("Hva er Aipify, og hva kan jeg gjøre i denne kontoen?"),
  true,
);
assert.equal(isAipifyOverviewQuery("Hva er Aipify?"), true);
assert.equal(
  isAipifyOverviewQuery("Hva er Aipify Academy, og hvordan starter jeg opplæringen?"),
  false,
);
assert.equal(
  isAipifyOverviewQuery("Hva er forskjellen mellom Kompis Web og Kompis Bedrift?"),
  false,
);
const overview = buildAipifyOverviewEvidence("no", "app");
assert.match(overview.naturalDraft ?? "", /arbeidsområdet ditt/);
assert.doesNotMatch(overview.naturalDraft ?? "", /Command Center|Business Operating System|Companion|ABOS/);
assert.ok(overview.actionKeys.includes("license"));
assert.equal(overview.sourceId, "aipify-overview");
assert.equal(
  preferAuthorizedLiveDraft(
    "Aipify er et Business Operating System (ABOS). Åpne Command Center og Aipify Companion.",
    {
      sourceId: "aipify-overview",
      naturalDraft: overview.naturalDraft,
    },
  ),
  true,
);

console.log("authorized-live-evidence.test.ts: ok");
