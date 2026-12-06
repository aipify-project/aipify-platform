import assert from "node:assert/strict";
import {
  COMMERCIAL_READINESS_EMAIL_EVENT_MATRIX,
  summarizeCommercialReadinessEmailMatrix,
} from "./commercial-readiness-event-matrix";
import { getSalesPartnerEmailTemplate } from "@/lib/sales-partner-commercial-product/email-templates";
import { SHARED_MARKETING_FORMATS } from "@/lib/shared-marketing/channel-formats";

assert.ok(COMMERCIAL_READINESS_EMAIL_EVENT_MATRIX.length >= 12);

for (const row of COMMERCIAL_READINESS_EMAIL_EVENT_MATRIX) {
  if (row.templateKey) {
    assert.ok(getSalesPartnerEmailTemplate(row.templateKey), `missing template ${row.templateKey}`);
    assert.notEqual(row.templateStatus, "missing_template");
  } else {
    assert.equal(row.templateStatus, "missing_template");
    assert.equal(row.sendGate, "blocked_missing_producer");
  }
}

const summary = summarizeCommercialReadinessEmailMatrix();
assert.equal(summary.missingTemplate, 1); // product_publication intentionally unmapped
assert.ok(summary.failClosedUntilYes >= 8);
assert.equal(summary.blockedExternalOwner, 1); // Stripe receipt

const facebookFormats = SHARED_MARKETING_FORMATS.filter((format) =>
  format.recommendedChannels.includes("facebook"),
);
assert.ok(facebookFormats.length > 0);

console.log("commercial-readiness-event-matrix.test.ts: ok");
