import assert from "node:assert/strict";
import { test } from "node:test";
import {
  renderGpSellerConfirmationEmail,
  resolveGpSellerEmailLocale,
} from "./confirmation-email";

test("resolveGpSellerEmailLocale falls back to en", () => {
  assert.equal(resolveGpSellerEmailLocale("no"), "no");
  assert.equal(resolveGpSellerEmailLocale("nb-NO"), "no");
  assert.equal(resolveGpSellerEmailLocale("xx"), "en");
  assert.equal(resolveGpSellerEmailLocale(null), "en");
});

test("application_received email is honest and includes friendly reference", () => {
  const rendered = renderGpSellerConfirmationEmail("application_received", "no", {
    name: "Kari Nordmann",
    recruitingCompany: "Aipify Group AS",
    applicationReference: "AIP-000099",
    status: "pending",
  });
  assert.match(rendered.subject, /selgersøknaden/i);
  assert.match(rendered.text, /AIP-000099/);
  assert.match(rendered.text, /Aipify Group AS/);
  assert.match(rendered.text, /Selgerpanelet/);
  assert.doesNotMatch(rendered.text, /godkjent automatisk|earnings guaranteed|approval guaranteed/i);
  assert.doesNotMatch(rendered.html, /#[0-9a-f]{8}-[0-9a-f]{4}/i);
  assert.match(rendered.html, /color:#FFFFFF/);
});

test("decision emails stay localized in active seller locales", () => {
  const english = {
    application_approved: "Your Aipify seller application was approved",
    application_rejected: "Update on your Aipify seller application",
    needs_information: "Additional information needed for your seller application",
  } as const;
  for (const locale of ["no", "sv", "da", "pl", "uk", "es"] as const) {
    for (const kind of ["application_approved", "application_rejected", "needs_information"] as const) {
      const rendered = renderGpSellerConfirmationEmail(kind, locale, {
        name: "Alex Example",
        recruitingCompany: "Aipify Group AS",
        applicationReference: "AIP-000099",
        status: kind === "application_approved" ? "approved" : kind === "application_rejected" ? "rejected" : "pending",
      });
      assert.notEqual(rendered.subject, english[kind]);
      assert.doesNotMatch(rendered.subject, /Your Aipify seller application was approved|Update on your Aipify seller application|Additional information needed/);
    }
  }
});

test("admin notify copy points to Platform sellers admin", () => {
  const rendered = renderGpSellerConfirmationEmail("admin_new_application", "en", {
    applicationReference: "AIP-000099",
    reason: "Applicant: Test · Country: NO",
  });
  assert.match(rendered.subject, /New Aipify seller application/i);
  assert.match(rendered.text, /platform\/sellers/i);
});
