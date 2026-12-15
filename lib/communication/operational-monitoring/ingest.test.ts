import assert from "node:assert/strict";
import { buildCicOperationalEvent } from "@/lib/commerce-integration-center/operational-events";
import {
  ingestCicOperationalEvent,
  ingestEmailDeliveryFailure,
  ingestOperationalCoreEvent,
} from "./ingest";

async function main() {
  const finance = await ingestOperationalCoreEvent({
    coreEvent: "payment_received_without_entitlement",
    recordRef: "pay_ref_1",
    title: "Entitlement missing",
    body: "Payment without license",
  });
  assert.equal(finance.ok, true);
  if (finance.ok) {
    assert.equal(finance.eventKey, "payment_received_entitlement_missing");
    assert.equal(finance.pushArmed, false);
    assert.equal(finance.emailArmed, false);
    assert.equal(finance.presenceWritten, false);
  }

  const cic = await ingestCicOperationalEvent({
    event: buildCicOperationalEvent({
      kind: "connector_failure",
      providerId: "shopify",
      connectionId: "conn_1",
      reasonCode: "oauth_revoked",
    }),
  });
  assert.equal(cic.ok, true);
  if (cic.ok) {
    assert.equal(cic.eventKey, "integration_failure");
  }

  const cicSkip = await ingestCicOperationalEvent({
    event: buildCicOperationalEvent({
      kind: "import_completed",
      providerId: "woocommerce",
      reasonCode: "ok",
    }),
  });
  assert.equal(cicSkip.ok, false);

  const emailFail = await ingestEmailDeliveryFailure({
    recordRef: "msg_1",
    reasonCode: "provider_rejected:500",
  });
  assert.equal(emailFail.ok, true);
  if (emailFail.ok) {
    assert.equal(emailFail.eventKey, "email_delivery_failed");
  }

  console.log("operational-monitoring/ingest.test.ts: ok");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
