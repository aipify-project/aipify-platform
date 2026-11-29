import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  KOMPIS_MULTI_WEBSITE_AGENT1_CONTRACT,
  canShowExtraWebsitePurchaseCta,
} from "./agent1-contract";

assert.equal(KOMPIS_MULTI_WEBSITE_AGENT1_CONTRACT.includedSitesPerOrdinarySubscription, 1);
assert.equal(KOMPIS_MULTI_WEBSITE_AGENT1_CONTRACT.extraSiteDiscountPercentOfOrdinary, 50);
assert.equal(KOMPIS_MULTI_WEBSITE_AGENT1_CONTRACT.priceHardcoded, false);
assert.equal(KOMPIS_MULTI_WEBSITE_AGENT1_CONTRACT.purchaseCtaAllowed, false);

assert.equal(
  canShowExtraWebsitePurchaseCta({ agent1PurchaseAllowed: true, quoteReady: true }),
  false,
);

const contractSrc = readFileSync(
  join(process.cwd(), "lib/kompis-multi-website/agent1-contract.ts"),
  "utf8",
);
assert.doesNotMatch(contractSrc, /\b249\b/);
assert.doesNotMatch(contractSrc, /\bNOK\s*\d/);
assert.match(contractSrc, /forbiddenFromAgent2/);

console.log("kompis-multi-website-v8: ok");
