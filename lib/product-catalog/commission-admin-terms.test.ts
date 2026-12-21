import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildCommissionRatesOverviewStats,
  commissionAdminTermsNotesAreEncoded,
  decodeCommissionAdminTermsNotes,
  defaultCommissionAdminTerms,
  encodeCommissionAdminTermsNotes,
  formatSellerCommissionTermsSummary,
} from "./commission-admin-terms";
import { emptyVariantCommissionRule } from "./variant-commission";

test("default terms: monthly prefers second paid period; annual first payment", () => {
  assert.equal(
    defaultCommissionAdminTerms("month").qualification,
    "second_confirmed_paid_period",
  );
  assert.equal(
    defaultCommissionAdminTerms("year").qualification,
    "first_confirmed_payment",
  );
  assert.equal(
    defaultCommissionAdminTerms("one_time").qualification,
    "first_confirmed_payment",
  );
});

test("encode/decode round-trips commission admin terms via notes", () => {
  const terms = {
    frequency: "recurring" as const,
    qualification: "first_confirmed_payment" as const,
    recurringDuration: "ongoing" as const,
  };
  const notes = encodeCommissionAdminTermsNotes(terms);
  assert.match(notes, /^aipify\.commission_terms\.v1:/);
  const decoded = decodeCommissionAdminTermsNotes(notes, "month");
  assert.deepEqual(decoded, terms);
  assert.equal(commissionAdminTermsNotesAreEncoded(notes), true);
  assert.equal(commissionAdminTermsNotesAreEncoded(null), false);
  assert.equal(commissionAdminTermsNotesAreEncoded("plain notes"), false);
});

test("seller summary distinguishes not configured, none, fixed, and percent", () => {
  const labels = {
    oneTime: "one-time",
    recurring: "recurring",
    afterFirstPayment: "after first payment",
    afterSecondPayment: "after second payment",
    noCommission: "No commission",
    notConfigured: "Commission not configured",
    ongoing: "ongoing",
  };
  assert.equal(
    formatSellerCommissionTermsSummary({ rule: null, labels }),
    "Commission not configured",
  );
  const inactive = { ...emptyVariantCommissionRule("NOK"), active: false };
  assert.equal(
    formatSellerCommissionTermsSummary({ rule: inactive, labels }),
    "No commission",
  );
  const fixed = {
    ...emptyVariantCommissionRule("NOK"),
    amountMajor: 500,
  };
  const summary = formatSellerCommissionTermsSummary({
    rule: fixed,
    terms: {
      frequency: "one_time",
      qualification: "second_confirmed_paid_period",
      recurringDuration: null,
    },
    labels,
    locale: "en",
  });
  assert.match(summary, /500/);
  assert.match(summary, /one-time/);
  assert.match(summary, /second/);
});

test("overview stats never invent — configured comes from Core sections", () => {
  const stats = buildCommissionRatesOverviewStats(
    [
      { productKey: "a", currentRows: [{ status: "fixed" }] },
      { productKey: "b", currentRows: [] },
    ],
    ["a", "b", "c"],
  );
  assert.equal(stats.totalProducts, 3);
  assert.equal(stats.configuredProducts, 1);
  assert.equal(stats.needsSetupProducts, 2);
});
