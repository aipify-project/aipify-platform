import assert from "node:assert/strict";
import {
  buildExtraDomainPricingEvidence,
  buildKompisWebPlanDiffEvidence,
  buildWebVsBedriftEvidence,
  isEcommerceHelpQuery,
  isExtraDomainPricingQuery,
  isKompisWebPlanDiffQuery,
  isLifetimeLicenseCustomersQuery,
  isPlatformSellerCountsQuery,
  isSellerCommissionCalcQuery,
  isWebVsBedriftQuery,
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
  isEcommerceHelpQuery("Jeg driver en nettbutikk. Hvordan kan Aipify hjelpe meg?"),
  true,
);
assert.equal(
  isSellerCommissionCalcQuery(
    "Hvor mye tjener jeg dersom jeg selger fem årsabonnement på Kompis Web Pro?",
  ),
  true,
);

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

console.log("authorized-live-evidence.test.ts: ok");
