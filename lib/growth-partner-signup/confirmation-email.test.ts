import assert from "node:assert/strict";
import { test } from "node:test";
import {
  renderGpSellerConfirmationEmail,
  resolveGpSellerEmailLocale,
} from "./confirmation-email";

test("resolveGpSellerEmailLocale keeps stored well-formed locales", () => {
  assert.equal(resolveGpSellerEmailLocale("no"), "no");
  assert.equal(resolveGpSellerEmailLocale("nb-NO"), "no");
  assert.equal(resolveGpSellerEmailLocale("de"), "de");
  assert.equal(resolveGpSellerEmailLocale("de-DE"), "de");
  assert.equal(resolveGpSellerEmailLocale("xx"), "xx");
  assert.equal(resolveGpSellerEmailLocale("not a locale"), "");
  assert.equal(resolveGpSellerEmailLocale(null), "");
});

test("missing seller email locale fails closed instead of sending unmarked English", () => {
  assert.throws(
    () =>
      renderGpSellerConfirmationEmail("application_approved", null, {
        name: "Alex Example",
        recruitingCompany: "Aipify Group AS",
        applicationReference: "AIP-000099",
        status: "approved",
      }),
    /locale_unavailable/,
  );
});

test("missing seller email copy fails closed instead of sending unmarked English", () => {
  assert.throws(
    () =>
      renderGpSellerConfirmationEmail("application_approved", "de", {
        name: "Alex Example",
        recruitingCompany: "Aipify Group AS",
        applicationReference: "AIP-000099",
        status: "approved",
      }),
    /locale_unavailable/,
  );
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
      assert.doesNotMatch(rendered.text, /Application status:|Approved|Rejected|Pending/);
    }
  }
});

test("Norwegian approval copy uses recipient greeting, company and Academy next step", () => {
  const rendered = renderGpSellerConfirmationEmail("application_approved", "no", {
    name: "Kari Nordmann",
    recruitingCompany: "Aipify Group AS",
    applicationReference: "AIP-000099",
    status: "approved",
  });
  assert.match(rendered.text, /Gratulerer, Kari Nordmann! Din selgersøknad er godkjent/);
  assert.match(rendered.text, /Velkommen som selger hos Aipify Group AS/);
  assert.match(rendered.text, /Aipify Academy/);
  assert.match(rendered.text, /Kompis/);
  assert.match(rendered.text, /AIP-000099/);
  assert.match(rendered.text, /Godkjent/);
  assert.match(rendered.text, /sales-partner\/academy/);
  assert.doesNotMatch(rendered.text, /Your Aipify seller application was approved/);
  assert.doesNotMatch(rendered.text, /provisjon garantert|earnings guaranteed/i);
  assert.match(rendered.text, /Aipify works for you/);
});

test("English approval copy uses Buddy, not Kompis", () => {
  const rendered = renderGpSellerConfirmationEmail("application_approved", "en", {
    name: "Alex Example",
    recruitingCompany: "Aipify Group AS",
    applicationReference: "AIP-000099",
    status: "approved",
  });
  assert.match(rendered.text, /Ask Buddy if you have questions/);
  assert.doesNotMatch(rendered.text, /Ask Kompis/);
});

test("lifecycle seller emails stay localized beyond the decision kinds", () => {
  const english = {
    welcome_seller: "Welcome to the Aipify seller program",
    academy_onboarding: "Start your Aipify Academy onboarding",
    certification_completed: "Certification completed",
    seller_access_activated: "Seller access activated",
  } as const;
  for (const locale of ["no", "sv", "da", "pl", "uk", "es"] as const) {
    for (const kind of [
      "welcome_seller",
      "academy_onboarding",
      "certification_completed",
      "seller_access_activated",
    ] as const) {
      const rendered = renderGpSellerConfirmationEmail(kind, locale, {
        name: "Alex Example",
        recruitingCompany: "Aipify Group AS",
        applicationReference: "AIP-000099",
        status: "approved",
      });
      assert.notEqual(rendered.subject, english[kind], `${locale} ${kind}`);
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
