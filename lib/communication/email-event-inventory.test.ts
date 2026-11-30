import assert from "node:assert/strict";
import {
  AIPIFY_EMAIL_EVENT_INVENTORY,
  footerPolicyForSharedEvent,
  summarizeEmailEventInventory,
} from "./email-event-inventory";
import { communicationMatrixDirections } from "./communication-matrix";

const summary = summarizeEmailEventInventory();
assert.equal(summary.transportGloballyAllowed, false);
assert.equal(summary.transportReady, 0);
assert.ok(summary.total >= 6);
assert.ok(summary.providerExceptions >= 1);

assert.equal(footerPolicyForSharedEvent("support_public_reply"), "system_footer_neutral");
assert.equal(footerPolicyForSharedEvent("feedback_admin_reply"), "system_footer_neutral");

const newsletter = AIPIFY_EMAIL_EVENT_INVENTORY.find(
  (r) => r.eventKey === "aipify_newsletter_twice_monthly",
);
assert.ok(newsletter);
assert.equal(newsletter?.footer, "system_footer_marketing");
assert.equal(newsletter?.transportReady, false);

const stripe = AIPIFY_EMAIL_EVENT_INVENTORY.find((r) => r.eventKey === "stripe_payment_receipt");
assert.equal(stripe?.footer, "provider_exception");
assert.equal(stripe?.owner, "provider_stripe");

assert.deepEqual(communicationMatrixDirections(), ["A", "B", "C", "D", "E", "F"]);

console.log("email-event-inventory.test.ts: ok");
