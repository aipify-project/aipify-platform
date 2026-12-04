import assert from "node:assert/strict";
import { selectStripeInvoiceDocumentUrl } from "./stripe-hosted-invoices";
import { buildCommerceInvoiceReadModel } from "./invoices-read";

{
  const paid = {
    id: "in_1UhA4YJYPkrdM68V13P7M7DG",
    status: "paid",
    invoice_pdf: "https://files.stripe.com/invoice_pdf/open-looking",
    hosted_invoice_url: "https://invoice.stripe.com/i/hosted",
    receipt_url: "https://pay.stripe.com/receipts/payment/paid-proof",
  };

  assert.equal(
    selectStripeInvoiceDocumentUrl({ invoice: paid, kind: "pdf" }),
    "https://pay.stripe.com/receipts/payment/paid-proof"
  );
  assert.equal(
    selectStripeInvoiceDocumentUrl({ invoice: paid, kind: "receipt" }),
    "https://pay.stripe.com/receipts/payment/paid-proof"
  );
  assert.equal(
    selectStripeInvoiceDocumentUrl({ invoice: paid, kind: "invoice" }),
    "https://files.stripe.com/invoice_pdf/open-looking"
  );
  assert.equal(
    selectStripeInvoiceDocumentUrl({ invoice: paid, kind: "hosted" }),
    "https://invoice.stripe.com/i/hosted"
  );
}

{
  const open = {
    id: "in_open",
    status: "open",
    invoice_pdf: "https://files.stripe.com/invoice_pdf/due",
    hosted_invoice_url: "https://invoice.stripe.com/i/pay",
  };
  assert.equal(
    selectStripeInvoiceDocumentUrl({ invoice: open, kind: "pdf" }),
    "https://files.stripe.com/invoice_pdf/due"
  );
}

{
  const model = buildCommerceInvoiceReadModel({
    stripeHostedInvoices: [
      {
        id: "in_1UhA4YJYPkrdM68V13P7M7DG",
        number: "SKOURGLZ-0001",
        status: "paid",
        currency: "nok",
        amount_paid: 49900,
        created: 1732890000,
        invoice_pdf: "https://files.stripe.com/invoice_pdf/x",
        receipt_url: "https://pay.stripe.com/receipts/payment/x",
      },
    ],
  });
  assert.equal(model.invoices[0]?.documentKind, "receipt");
  assert.match(model.invoices[0]?.pdfUrl ?? "", /kind=receipt/);
  assert.match(model.invoices[0]?.invoiceDocumentUrl ?? "", /kind=invoice/);
}

console.log("stripe-invoice-document.test.ts: ok");
