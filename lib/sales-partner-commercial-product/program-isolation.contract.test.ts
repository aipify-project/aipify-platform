import assert from "node:assert/strict";
import { SELLER_JOURNEY_ROUTES } from "./seller-journey-routes";
import { ACTIVE_SELLER_CAPACITY_DEFINITION } from "./active-seller-capacity";
import { PUBLIC_RECRUITMENT_APPLY_ACTIVATED } from "./public-recruitment-core";
import { RECRUITMENT_LANDING_WRITES_ACTIVATED } from "./recruitment-landing";
import { SELLER_APPLICATION_WRITES_ACTIVATED } from "./seller-membership-list";

/**
 * Agent 2 commercial readiness — keep Aipify-owned seller plane and
 * tenant Sales Partner plane isolated; merchant capacity stays entitlement-bound.
 */

assert.equal(SELLER_JOURNEY_ROUTES.growthPartnersSellers, "/platform/sellers");
assert.equal(SELLER_JOURNEY_ROUTES.merchantAdminHome, "/app/sales-partner");
assert.notEqual(
  SELLER_JOURNEY_ROUTES.growthPartnersSellers,
  SELLER_JOURNEY_ROUTES.merchantAdminHome,
);

assert.match(SELLER_JOURNEY_ROUTES.publicJoinPrefix, /^\/join\//);
assert.match(SELLER_JOURNEY_ROUTES.sellerSignIn, /\/login\?next=/);

assert.equal(ACTIVE_SELLER_CAPACITY_DEFINITION.activeSellerRole, "seller");
assert.ok(
  ACTIVE_SELLER_CAPACITY_DEFINITION.excludedRoles.includes("program_owner"),
  "program owners must not consume merchant seats",
);
assert.match(
  ACTIVE_SELLER_CAPACITY_DEFINITION.agent2Alignment,
  /no local seat math/i,
);

// Production compile defaults remain fail-closed (Staging YES flips env gates).
assert.equal(PUBLIC_RECRUITMENT_APPLY_ACTIVATED, false);
assert.equal(RECRUITMENT_LANDING_WRITES_ACTIVATED, false);
assert.equal(SELLER_APPLICATION_WRITES_ACTIVATED, false);

console.log("program-isolation.contract: PASS");
