/**
 * SP-JOURNEY01/02/07 presentation contracts — dual links, language tiles, marketing empties.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SALES_PARTNER_SELLER_SIGN_IN_PATH } from "@/components/app/sales-partner-commercial/SalesPartnerRecruitmentOverviewCard";

const overview = readFileSync(
  join(
    process.cwd(),
    "components/app/sales-partner-commercial/SalesPartnerRecruitmentOverviewCard.tsx",
  ),
  "utf8",
);
const settings = readFileSync(
  join(
    process.cwd(),
    "components/app/sales-partner-commercial/SalesPartnerRecruitmentSettingsPanel.tsx",
  ),
  "utf8",
);
const marketing = readFileSync(
  join(
    process.cwd(),
    "components/app/sales-partner-commercial/SalesPartnerMarketingHubPanel.tsx",
  ),
  "utf8",
);

assert.equal(
  SALES_PARTNER_SELLER_SIGN_IN_PATH,
  "/login?next=%2Fapp%2Fsales-partner",
);
assert.match(overview, /recruitmentLinkTitle/);
assert.match(overview, /recruitmentSellerPortalTitle/);
assert.match(overview, /SALES_PARTNER_SELLER_SIGN_IN_PATH/);
assert.doesNotMatch(overview, /invitation.?token|private.?token/i);

assert.match(settings, /recruitmentAddLanguage/);
assert.match(settings, /getCustomerActiveLocaleDefinitions|LocaleFlagMark|flagSrc/);
assert.doesNotMatch(settings, /<select[\s\S]*recruitmentAddLanguage/);

assert.match(marketing, /marketingInviteSellersCta/);
assert.match(marketing, /sellers\?tab=applications/);
assert.match(marketing, /marketingLearningCreateBlocked/);
assert.match(marketing, /marketingMaterialsUploadBlocked/);

console.log("sp-journey-v7.contract.test.ts: ok");
