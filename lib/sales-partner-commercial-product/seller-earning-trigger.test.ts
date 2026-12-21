import assert from "node:assert/strict";
import test from "node:test";
import { encodeCommissionAdminTermsNotes } from "@/lib/product-catalog/commission-admin-terms";
import {
  aipifyProgramEarningTrigger,
  resolveAipifySellerEarningTrigger,
  resolveMerchantSellerEarningTrigger,
} from "./seller-earning-trigger";

test("Aipify monthly program waits for the second paid period", () => {
  assert.equal(aipifyProgramEarningTrigger("month"), "second_distinct_paid_period");
  assert.equal(aipifyProgramEarningTrigger("year"), "first_confirmed_payment");
  assert.equal(aipifyProgramEarningTrigger("one_time"), "first_confirmed_payment");
});

test("Aipify unencoded notes use program interval rules, not merchant defaults", () => {
  const monthly = resolveAipifySellerEarningTrigger({ notes: null, interval: "month" });
  assert.equal(monthly.trigger, "second_distinct_paid_period");
  assert.equal(monthly.authoritative, true);
  const annual = resolveAipifySellerEarningTrigger({ notes: "", interval: "year" });
  assert.equal(annual.trigger, "first_confirmed_payment");
});

test("encoded Core notes override Aipify interval defaults", () => {
  const notes = encodeCommissionAdminTermsNotes({
    frequency: "one_time",
    qualification: "first_confirmed_payment",
    recurringDuration: null,
  });
  const resolved = resolveAipifySellerEarningTrigger({ notes, interval: "month" });
  assert.equal(resolved.trigger, "first_confirmed_payment");
  assert.equal(resolved.authoritative, true);
});

test("merchant trigger is shown only when Core stored an explicit value", () => {
  assert.deepEqual(resolveMerchantSellerEarningTrigger("second_distinct_paid_period"), {
    trigger: "second_distinct_paid_period",
    authoritative: true,
  });
  assert.deepEqual(resolveMerchantSellerEarningTrigger(null), {
    trigger: "first_confirmed_payment",
    authoritative: false,
  });
  assert.equal(resolveMerchantSellerEarningTrigger("aipify_default").authoritative, false);
});
