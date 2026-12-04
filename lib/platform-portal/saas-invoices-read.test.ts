import assert from "node:assert/strict";
import {
  buildPlatformSaasInvoiceRows,
  collectKnownStripeInvoiceIdsFromPaymentEvents,
} from "./saas-invoices-read";

{
  const refs = collectKnownStripeInvoiceIdsFromPaymentEvents([
    {
      provider_event_id: "evt_1UhA4zJYPkrdM68VOOjFcV3j",
      status: "processed",
      event_type: "payment_succeeded",
      customer_id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      raw_payload: {
        invoice: "in_1UhA4YJYPkrdM68V13P7M7DG",
        amount_total: 49900,
        currency: "nok",
        metadata: { aipify_org_id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee" },
      },
    },
    {
      provider_event_id: "71e683ce-0000-4000-8000-000000000001",
      status: "processed",
      event_type: "payment_succeeded",
      raw_payload: { invoice: "in_synthetic" },
    },
  ]);
  assert.equal(refs.length, 1);
  assert.equal(refs[0]?.invoiceId, "in_1UhA4YJYPkrdM68V13P7M7DG");
}

void (async () => {
  const rows = await buildPlatformSaasInvoiceRows({
    events: [
      {
        provider_event_id: "evt_1UhA4zJYPkrdM68VOOjFcV3j",
        event_type: "payment_succeeded",
        raw_payload: {
          invoice: "in_1UhA4YJYPkrdM68V13P7M7DG",
          metadata: { aipify_org_id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee" },
        },
      },
    ],
    retrieveInvoice: async () => ({
      id: "in_1UhA4YJYPkrdM68V13P7M7DG",
      number: "SKOURGLZ-0001",
      status: "paid",
      currency: "nok",
      amount_paid: 49900,
      created: 1732890000,
      invoice_pdf: "https://files.stripe.com/invoice_pdf/x",
      hosted_invoice_url: "https://invoice.stripe.com/i/x",
      receipt_url: "https://pay.stripe.com/receipts/payment/x",
    }),
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.amountMajor, 499);
  assert.equal(rows[0]?.currency, "NOK");
  assert.equal(rows[0]?.number, "SKOURGLZ-0001");
  assert.equal(rows[0]?.hasPdf, true);
  assert.equal(rows[0]?.hasReceipt, true);
  assert.equal(rows[0]?.documentKind, "receipt");
  console.log("saas-invoices-read.test.ts: ok");
})();
