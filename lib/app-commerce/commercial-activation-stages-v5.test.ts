/**
 * V5 commercial activation stages — order + no-repeat invariants.
 */
import assert from "node:assert/strict";
import {
  COMMERCIAL_ACTIVATION_STAGES_CONTRACT_ID,
  buildCommercialActivationStagesV5,
} from "./commercial-activation-stages-v5";
import { A1_PURCHASE_MENU_ACTIVATION_TOKEN_REQUIRED } from "@/lib/aipify-booking-rental/v6/a1-purchase-menu-activation";

const stages = buildCommercialActivationStagesV5({
  ...process.env,
  AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED: undefined,
});

assert.equal(stages.contractId, COMMERCIAL_ACTIVATION_STAGES_CONTRACT_ID);
assert.equal(stages.stripeLive51, "done_do_not_repeat");
assert.equal(stages.financeRlsP0, "done_do_not_repeat");
assert.equal(stages.bookingRentalOverlapSqlProduction, "done_per_agent5_apply_result");
assert.equal(stages.bookingRentalCheckoutOpen, false);
assert.ok(stages.spacePackGapMissingVariants >= 2);

const byId = Object.fromEntries(stages.stages.map((s) => [s.id, s]));
assert.equal(byId.demo_ordinary_org?.token, "YES_PRODUCTION_AIPIFY_DEMO_ORDINARY_CUSTOMER_ORG_V1");
assert.equal(byId.demo_ordinary_org?.status, "ready_awaiting_yes");
assert.equal(byId.authorized_customer_org?.status, "blocked_dependency");
assert.equal(byId.checkout_flags?.status, "blocked_dependency");
assert.equal(byId.first_ordinary_purchase?.status, "blocked_dependency");
assert.equal(byId.booking_rental_purchase?.token, A1_PURCHASE_MENU_ACTIVATION_TOKEN_REQUIRED);
assert.equal(byId.booking_rental_purchase?.status, "blocked_peer");
assert.equal(byId.space_pack_bind?.token, "YES_PRODUCTION_SPACE_PACK_LIVE_BIND");
assert.equal(byId.partners_retirement?.token, "YES_RETIRE_AUTHENTICATED_PARTNERS_SHELL");

assert.ok(stages.copyReadyOwnerSequence.length >= 5);
assert.ok(
  !stages.stages.some((s) =>
    /stripe.*51|finance.*rls/i.test(s.token ?? "") || s.id === "stripe_live_51" || s.id === "finance_rls",
  ),
);

console.log("commercial-activation-stages-v5.test.ts: ok");
